import { Router, type IRouter } from "express";
import { desc, eq, or, sql } from "drizzle-orm";
import { db, eventSettingsTable, guestsTable } from "@workspace/db";
import {
  GetAdminSessionResponse,
  LoginAdminBody,
  LoginAdminResponse,
  LogoutAdminResponse,
  ChangeAdminPinBody,
  ChangeAdminPinResponse,
  GetAdminSummaryResponse,
  UpdateEventInfoBody,
  UpdateEventInfoResponse,
  ListGuestsQueryParams,
  ListGuestsResponse,
  CreateGuestBody,
  CreateGuestResponse,
  BulkCreateGuestsBody,
  BulkCreateGuestsResponse,
  UpdateGuestParams,
  UpdateGuestBody,
  UpdateGuestResponse,
  DeleteGuestParams,
  DeleteGuestResponse,
  CheckInGuestBody,
  CheckInGuestResponse,
  MarkGuestInviteSentParams,
  MarkGuestInviteSentResponse,
  UndoGuestCheckInParams,
  UndoGuestCheckInResponse,
} from "@workspace/api-zod";
import {
  clearAdminSessionCookie,
  createSessionToken,
  hashPin,
  isRequestAuthenticated,
  requireAdmin,
  setAdminSessionCookie,
  verifyPin,
} from "../lib/auth";
import {
  ensureEventSettings,
  generateInviteCode,
  generateQrToken,
  serializeEvent,
  serializeGuest,
} from "../lib/eventDefaults";

const router: IRouter = Router();

router.get("/admin/auth/session", async (req, res) => {
  try {
    const settings = await ensureEventSettings();
    const payload = GetAdminSessionResponse.parse({
      authenticated: isRequestAuthenticated(req),
      hasCustomPin: settings.hasCustomPin,
    });
    res.json(payload);
  } catch (err) {
    req.log.error({ err }, "Failed to check admin session");
    res.status(500).json({ error: "No se pudo verificar la sesión." });
  }
});

router.post("/admin/auth/login", async (req, res) => {
  const parsed = LoginAdminBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Ingresa un PIN válido (mínimo 4 caracteres)." });
    return;
  }

  try {
    const settings = await ensureEventSettings();
    const valid = verifyPin(parsed.data.pin.trim(), settings.adminPinHash);
    if (!valid) {
      res.status(401).json({ error: "PIN incorrecto. Inténtalo nuevamente." });
      return;
    }

    const token = createSessionToken();
    setAdminSessionCookie(res, token);

    const payload = LoginAdminResponse.parse({
      authenticated: true,
      hasCustomPin: settings.hasCustomPin,
    });
    res.json(payload);
  } catch (err) {
    req.log.error({ err }, "Failed admin login");
    res.status(500).json({ error: "Error al iniciar sesión." });
  }
});

router.post("/admin/auth/logout", async (req, res) => {
  try {
    clearAdminSessionCookie(res);
    const settings = await ensureEventSettings();
    const payload = LogoutAdminResponse.parse({
      authenticated: false,
      hasCustomPin: settings.hasCustomPin,
    });
    res.json(payload);
  } catch (err) {
    req.log.error({ err }, "Failed admin logout");
    res.status(500).json({ error: "Error al cerrar sesión." });
  }
});

router.post("/admin/auth/change-pin", requireAdmin, async (req, res) => {
  const parsed = ChangeAdminPinBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "El PIN debe tener al menos 4 caracteres." });
    return;
  }

  try {
    const settings = await ensureEventSettings();
    if (!verifyPin(parsed.data.currentPin.trim(), settings.adminPinHash)) {
      res.status(401).json({ error: "El PIN actual es incorrecto." });
      return;
    }

    await db
      .update(eventSettingsTable)
      .set({
        adminPinHash: hashPin(parsed.data.newPin.trim()),
        hasCustomPin: true,
        updatedAt: new Date(),
      })
      .where(eq(eventSettingsTable.id, 1));

    const payload = ChangeAdminPinResponse.parse({
      authenticated: true,
      hasCustomPin: true,
    });
    res.json(payload);
  } catch (err) {
    req.log.error({ err }, "Failed to change admin PIN");
    res.status(500).json({ error: "No se pudo actualizar el PIN." });
  }
});

router.get("/admin/summary", requireAdmin, async (req, res) => {
  try {
    const guests = await db
      .select()
      .from(guestsTable)
      .orderBy(desc(guestsTable.createdAt));

    let totalInvitedSeats = 0;
    let confirmedGuests = 0;
    let confirmedSeats = 0;
    let pendingGuests = 0;
    let pendingSeats = 0;
    let declinedGuests = 0;
    let checkedInGuests = 0;
    let checkedInSeats = 0;

    type RawActivity = {
      id: string;
      guestName: string;
      guestCode: string;
      type: "rsvp_confirmed" | "rsvp_declined" | "checked_in" | "created";
      detail: string;
      timestamp: Date;
    };

    const activities: RawActivity[] = [];

    for (const g of guests) {
      totalInvitedSeats += g.maxPasses;

      if (g.rsvpStatus === "confirmed") {
        confirmedGuests += 1;
        confirmedSeats += g.attendingCount > 0 ? g.attendingCount : g.maxPasses;
      } else if (g.rsvpStatus === "declined") {
        declinedGuests += 1;
      } else {
        pendingGuests += 1;
        pendingSeats += g.maxPasses;
      }

      if (g.checkedInAt) {
        checkedInGuests += 1;
        checkedInSeats +=
          g.checkedInSeats > 0
            ? g.checkedInSeats
            : g.attendingCount > 0
              ? g.attendingCount
              : g.maxPasses;
        activities.push({
          id: `checkin-${g.id}`,
          guestName: g.name,
          guestCode: g.inviteCode,
          type: "checked_in",
          detail: `Registrado en puerta (${g.checkedInSeats || g.attendingCount || g.maxPasses} ${
            (g.checkedInSeats || g.attendingCount || g.maxPasses) === 1 ? "pase" : "pases"
          })`,
          timestamp: g.checkedInAt,
        });
      }

      if (g.respondedAt && g.rsvpStatus === "confirmed") {
        activities.push({
          id: `rsvp-c-${g.id}`,
          guestName: g.name,
          guestCode: g.inviteCode,
          type: "rsvp_confirmed",
          detail: `Confirmó asistencia (${g.attendingCount} de ${g.maxPasses} ${
            g.maxPasses === 1 ? "pase" : "pases"
          })`,
          timestamp: g.respondedAt,
        });
      } else if (g.respondedAt && g.rsvpStatus === "declined") {
        activities.push({
          id: `rsvp-d-${g.id}`,
          guestName: g.name,
          guestCode: g.inviteCode,
          type: "rsvp_declined",
          detail: "Declinó la invitación",
          timestamp: g.respondedAt,
        });
      } else {
        activities.push({
          id: `created-${g.id}`,
          guestName: g.name,
          guestCode: g.inviteCode,
          type: "created",
          detail: `Invitación creada (${g.maxPasses} ${g.maxPasses === 1 ? "pase" : "pases"})`,
          timestamp: g.createdAt,
        });
      }
    }

    activities.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

    const payload = GetAdminSummaryResponse.parse({
      totalGuests: guests.length,
      totalInvitedSeats,
      confirmedGuests,
      confirmedSeats,
      pendingGuests,
      pendingSeats,
      declinedGuests,
      checkedInGuests,
      checkedInSeats,
      recentActivity: activities.slice(0, 12).map((item) => ({
        ...item,
        timestamp: item.timestamp.toISOString(),
      })),
    });

    res.json(payload);
  } catch (err) {
    req.log.error({ err }, "Failed to build admin summary");
    res.status(500).json({ error: "No se pudo cargar el resumen." });
  }
});

router.patch("/admin/event", requireAdmin, async (req, res) => {
  const parsed = UpdateEventInfoBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Datos del evento inválidos." });
    return;
  }

  try {
    await ensureEventSettings();
    const updates = parsed.data;
    const [updated] = await db
      .update(eventSettingsTable)
      .set({
        ...(updates.honoreeName !== undefined ? { honoreeName: updates.honoreeName } : {}),
        ...(updates.eventDateIso !== undefined ? { eventDateIso: updates.eventDateIso } : {}),
        ...(updates.venueName !== undefined ? { venueName: updates.venueName } : {}),
        ...(updates.venueCity !== undefined ? { venueCity: updates.venueCity } : {}),
        ...(updates.venueMapUrl !== undefined ? { venueMapUrl: updates.venueMapUrl } : {}),
        ...(updates.hotelName !== undefined ? { hotelName: updates.hotelName } : {}),
        ...(updates.hotelBookingUrl !== undefined ? { hotelBookingUrl: updates.hotelBookingUrl } : {}),
        ...(updates.organizerName !== undefined ? { organizerName: updates.organizerName } : {}),
        ...(updates.organizerWhatsappUrl !== undefined
          ? { organizerWhatsappUrl: updates.organizerWhatsappUrl }
          : {}),
        ...(updates.dressCodeEs !== undefined ? { dressCodeEs: updates.dressCodeEs } : {}),
        ...(updates.dressCodeEn !== undefined ? { dressCodeEn: updates.dressCodeEn } : {}),
        ...(updates.dressCodeNoteEs !== undefined ? { dressCodeNoteEs: updates.dressCodeNoteEs } : {}),
        ...(updates.dressCodeNoteEn !== undefined ? { dressCodeNoteEn: updates.dressCodeNoteEn } : {}),
        ...(updates.themeEs !== undefined ? { themeEs: (updates.themeEs ?? "").trim() } : {}),
        ...(updates.themeEn !== undefined ? { themeEn: (updates.themeEn ?? "").trim() } : {}),
        ...(updates.giftNoteEs !== undefined ? { giftNoteEs: updates.giftNoteEs } : {}),
        ...(updates.giftNoteEn !== undefined ? { giftNoteEn: updates.giftNoteEn } : {}),
        ...(updates.schedule !== undefined ? { scheduleJson: JSON.stringify(updates.schedule) } : {}),
        ...(updates.rsvpDeadline !== undefined ? { rsvpDeadline: updates.rsvpDeadline } : {}),
        ...(updates.rsvpNoteEs !== undefined ? { rsvpNoteEs: updates.rsvpNoteEs } : {}),
        ...(updates.rsvpNoteEn !== undefined ? { rsvpNoteEn: updates.rsvpNoteEn } : {}),
        ...(updates.welcomeMessageEs !== undefined
          ? { welcomeMessageEs: updates.welcomeMessageEs }
          : {}),
        ...(updates.welcomeMessageEn !== undefined
          ? { welcomeMessageEn: updates.welcomeMessageEn }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(eventSettingsTable.id, 1))
      .returning();

    if (!updated) {
      res.status(404).json({ error: "Configuración del evento no encontrada." });
      return;
    }

    const payload = UpdateEventInfoResponse.parse(serializeEvent(updated));
    res.json(payload);
  } catch (err) {
    req.log.error({ err }, "Failed to update event info");
    res.status(500).json({ error: "No se pudo actualizar el evento." });
  }
});

router.get("/admin/guests", requireAdmin, async (req, res) => {
  const parsedQuery = ListGuestsQueryParams.safeParse(req.query);
  if (!parsedQuery.success) {
    res.status(400).json({ error: "Filtros inválidos." });
    return;
  }

  try {
    const { status, search } = parsedQuery.data;
    const allGuests = await db
      .select()
      .from(guestsTable)
      .orderBy(desc(guestsTable.createdAt));

    const q = search?.trim().toLowerCase() ?? "";

    const filtered = allGuests.filter((g) => {
      if (status === "checked_in" && !g.checkedInAt) return false;
      if (status === "not_sent" && g.inviteSentAt) return false;
      if (
        status &&
        status !== "all" &&
        status !== "checked_in" &&
        status !== "not_sent" &&
        g.rsvpStatus !== status
      ) {
        return false;
      }
      if (q) {
        const haystack = [
          g.name,
          g.inviteCode,
          g.phone ?? "",
          g.email ?? "",
          g.tableName ?? "",
          g.groupLabel ?? "",
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    const payload = ListGuestsResponse.parse(filtered.map(serializeGuest));
    res.json(payload);
  } catch (err) {
    req.log.error({ err }, "Failed to list guests");
    res.status(500).json({ error: "No se pudo cargar la lista de invitados." });
  }
});

router.post("/admin/guests", requireAdmin, async (req, res) => {
  const parsed = CreateGuestBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Datos del invitado inválidos." });
    return;
  }

  try {
    const input = parsed.data;
    const [created] = await db
      .insert(guestsTable)
      .values({
        name: input.name.trim(),
        inviteCode: generateInviteCode(input.name),
        qrToken: generateQrToken(),
        phone: input.phone?.trim() || null,
        email: input.email?.trim() || null,
        maxPasses: input.maxPasses,
        attendingCount: 0,
        rsvpStatus: "pending",
        preferredLanguage: input.preferredLanguage ?? "es",
        tableName: input.tableName?.trim() || null,
        groupLabel: input.groupLabel?.trim() || null,
        notes: input.notes?.trim() || null,
      })
      .returning();

    if (!created) {
      res.status(500).json({ error: "No se pudo crear el invitado." });
      return;
    }

    const payload = CreateGuestResponse.parse(serializeGuest(created));
    res.status(201).json(payload);
  } catch (err) {
    req.log.error({ err }, "Failed to create guest");
    res.status(500).json({ error: "No se pudo crear el invitado." });
  }
});

router.post("/admin/guests/bulk", requireAdmin, async (req, res) => {
  const parsed = BulkCreateGuestsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Lista de invitados inválida." });
    return;
  }

  try {
    const rowsToInsert = parsed.data.guests.map((input) => ({
      name: input.name.trim(),
      inviteCode: generateInviteCode(input.name),
      qrToken: generateQrToken(),
      phone: input.phone?.trim() || null,
      email: input.email?.trim() || null,
      maxPasses: input.maxPasses,
      attendingCount: 0,
      rsvpStatus: "pending",
      preferredLanguage: input.preferredLanguage ?? "es",
      tableName: input.tableName?.trim() || null,
      groupLabel: input.groupLabel?.trim() || null,
      notes: input.notes?.trim() || null,
    }));

    const created = await db.insert(guestsTable).values(rowsToInsert).returning();
    const payload = BulkCreateGuestsResponse.parse({
      created: created.map(serializeGuest),
      count: created.length,
    });
    res.status(201).json(payload);
  } catch (err) {
    req.log.error({ err }, "Failed bulk guest creation");
    res.status(500).json({ error: "No se pudieron importar los invitados." });
  }
});

router.patch("/admin/guests/:id", requireAdmin, async (req, res) => {
  const parsedParams = UpdateGuestParams.safeParse(req.params);
  const parsedBody = UpdateGuestBody.safeParse(req.body);
  if (!parsedParams.success || !parsedBody.success) {
    res.status(400).json({ error: "Datos inválidos para actualizar invitado." });
    return;
  }

  try {
    const id = parsedParams.data.id;
    const updates = parsedBody.data;
    const [existing] = await db
      .select()
      .from(guestsTable)
      .where(eq(guestsTable.id, id))
      .limit(1);

    if (!existing) {
      res.status(404).json({ error: "Invitado no encontrado." });
      return;
    }

    const nextStatus = updates.rsvpStatus ?? existing.rsvpStatus;
    const nextMaxPasses = updates.maxPasses ?? existing.maxPasses;
    let nextAttending =
      updates.attendingCount !== undefined
        ? updates.attendingCount
        : existing.attendingCount;

    if (nextStatus === "declined") {
      nextAttending = 0;
    } else if (nextStatus === "confirmed" && nextAttending === 0) {
      nextAttending = nextMaxPasses;
    } else if (nextAttending > nextMaxPasses) {
      nextAttending = nextMaxPasses;
    }

    const [updated] = await db
      .update(guestsTable)
      .set({
        ...(updates.name !== undefined ? { name: updates.name.trim() } : {}),
        ...(updates.phone !== undefined ? { phone: updates.phone?.trim() || null } : {}),
        ...(updates.email !== undefined ? { email: updates.email?.trim() || null } : {}),
        maxPasses: nextMaxPasses,
        attendingCount: nextAttending,
        rsvpStatus: nextStatus,
        ...(updates.preferredLanguage !== undefined
          ? { preferredLanguage: updates.preferredLanguage }
          : {}),
        ...(updates.tableName !== undefined
          ? { tableName: updates.tableName?.trim() || null }
          : {}),
        ...(updates.groupLabel !== undefined
          ? { groupLabel: updates.groupLabel?.trim() || null }
          : {}),
        ...(updates.notes !== undefined ? { notes: updates.notes?.trim() || null } : {}),
        ...(updates.rsvpStatus !== undefined &&
        updates.rsvpStatus !== existing.rsvpStatus
          ? { respondedAt: updates.rsvpStatus === "pending" ? null : new Date() }
          : {}),
      })
      .where(eq(guestsTable.id, id))
      .returning();

    if (!updated) {
      res.status(404).json({ error: "Invitado no encontrado." });
      return;
    }

    const payload = UpdateGuestResponse.parse(serializeGuest(updated));
    res.json(payload);
  } catch (err) {
    req.log.error({ err }, "Failed to update guest");
    res.status(500).json({ error: "No se pudo actualizar el invitado." });
  }
});

router.delete("/admin/guests/:id", requireAdmin, async (req, res) => {
  const parsedParams = DeleteGuestParams.safeParse(req.params);
  if (!parsedParams.success) {
    res.status(400).json({ error: "ID de invitado inválido." });
    return;
  }

  try {
    const [deleted] = await db
      .delete(guestsTable)
      .where(eq(guestsTable.id, parsedParams.data.id))
      .returning();

    if (!deleted) {
      res.status(404).json({ error: "Invitado no encontrado." });
      return;
    }

    const payload = DeleteGuestResponse.parse({
      deleted: true,
      id: deleted.id,
    });
    res.json(payload);
  } catch (err) {
    req.log.error({ err }, "Failed to delete guest");
    res.status(500).json({ error: "No se pudo eliminar el invitado." });
  }
});

router.post("/admin/checkin", requireAdmin, async (req, res) => {
  const parsed = CheckInGuestBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Código o token QR inválido." });
    return;
  }

  try {
    const raw = parsed.data.codeOrToken.trim();
    // Extract invite code if someone scanned a full URL ending in /i/<code>
    const urlMatch = raw.match(/\/i\/([^/?#]+)/i);
    const lookupValue = (urlMatch?.[1] ?? raw).trim().toLowerCase();

    const [guest] = await db
      .select()
      .from(guestsTable)
      .where(
        or(
          sql`lower(${guestsTable.qrToken}) = ${lookupValue}`,
          sql`lower(${guestsTable.inviteCode}) = ${lookupValue}`,
        ),
      )
      .limit(1);

    if (!guest) {
      res.status(404).json({ error: "Pase no encontrado. Verifica el código QR o código de invitación." });
      return;
    }

    const expectedSeats = guest.attendingCount > 0 ? guest.attendingCount : guest.maxPasses;
    const alreadySeats = guest.checkedInSeats || 0;

    if (guest.checkedInAt && alreadySeats >= expectedSeats) {
      const payload = CheckInGuestResponse.parse({
        status: "already_checked_in",
        guest: serializeGuest(guest),
        message: `${guest.name} ya completó el registro (${alreadySeats} de ${expectedSeats} ${
          expectedSeats === 1 ? "pase" : "pases"
        }).`,
        remainingSeats: 0,
      });
      res.json(payload);
      return;
    }

    if (guest.rsvpStatus === "declined") {
      const payload = CheckInGuestResponse.parse({
        status: "not_confirmed",
        guest: serializeGuest(guest),
        message: `${guest.name} había marcado que no asistiría.`,
        remainingSeats: 0,
      });
      res.json(payload);
      return;
    }

    const remainingBefore = Math.max(1, expectedSeats - alreadySeats);
    const arrivingNow = parsed.data.checkedInSeats
      ? Math.min(parsed.data.checkedInSeats, remainingBefore)
      : remainingBefore;
    const newTotal = alreadySeats + arrivingNow;
    const remainingAfter = Math.max(0, expectedSeats - newTotal);

    const [updated] = await db
      .update(guestsTable)
      .set({
        checkedInAt: new Date(),
        checkedInSeats: newTotal,
        rsvpStatus: "confirmed",
        attendingCount: guest.attendingCount > 0 ? guest.attendingCount : expectedSeats,
        respondedAt: guest.respondedAt ?? new Date(),
      })
      .where(eq(guestsTable.id, guest.id))
      .returning();

    if (!updated) {
      res.status(404).json({ error: "Invitado no encontrado." });
      return;
    }

    const payload = CheckInGuestResponse.parse({
      status: "checked_in",
      guest: serializeGuest(updated),
      message:
        remainingAfter > 0
          ? `Ingresaron ${arrivingNow} de ${updated.name} (${newTotal}/${expectedSeats} en sala, faltan ${remainingAfter}).`
          : `Bienvenido(a) ${updated.name} — ${newTotal} de ${expectedSeats} ${
              expectedSeats === 1 ? "pase validado" : "pases validados"
            }.`,
      remainingSeats: remainingAfter,
    });
    res.json(payload);
  } catch (err) {
    req.log.error({ err }, "Failed guest check-in");
    res.status(500).json({ error: "Error al registrar el check-in." });
  }
});

router.post("/admin/guests/:id/mark-sent", requireAdmin, async (req, res) => {
  const parsedParams = MarkGuestInviteSentParams.safeParse(req.params);
  if (!parsedParams.success) {
    res.status(400).json({ error: "ID de invitado inválido." });
    return;
  }

  try {
    const [updated] = await db
      .update(guestsTable)
      .set({ inviteSentAt: new Date() })
      .where(eq(guestsTable.id, parsedParams.data.id))
      .returning();

    if (!updated) {
      res.status(404).json({ error: "Invitado no encontrado." });
      return;
    }

    const payload = MarkGuestInviteSentResponse.parse(serializeGuest(updated));
    res.json(payload);
  } catch (err) {
    req.log.error({ err }, "Failed mark guest invite sent");
    res.status(500).json({ error: "No se pudo marcar como enviada." });
  }
});

router.post("/admin/guests/:id/undo-checkin", requireAdmin, async (req, res) => {
  const parsedParams = UndoGuestCheckInParams.safeParse(req.params);
  if (!parsedParams.success) {
    res.status(400).json({ error: "ID de invitado inválido." });
    return;
  }

  try {
    const [updated] = await db
      .update(guestsTable)
      .set({
        checkedInAt: null,
        checkedInSeats: 0,
      })
      .where(eq(guestsTable.id, parsedParams.data.id))
      .returning();

    if (!updated) {
      res.status(404).json({ error: "Invitado no encontrado." });
      return;
    }

    const payload = UndoGuestCheckInResponse.parse(serializeGuest(updated));
    res.json(payload);
  } catch (err) {
    req.log.error({ err }, "Failed undo check-in");
    res.status(500).json({ error: "No se pudo revertir el check-in." });
  }
});

export default router;
