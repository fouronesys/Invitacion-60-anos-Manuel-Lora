import { Router, type IRouter } from "express";
import { eq, sql } from "drizzle-orm";
import { db, guestsTable } from "@workspace/db";
import {
  GetEventInfoResponse,
  GetInvitationByCodeParams,
  GetInvitationByCodeResponse,
  SubmitGuestRsvpParams,
  SubmitGuestRsvpBody,
  SubmitGuestRsvpResponse,
} from "@workspace/api-zod";
import {
  ensureEventSettings,
  serializeEvent,
  serializeGuest,
} from "../lib/eventDefaults";

const router: IRouter = Router();

router.get("/event", async (req, res) => {
  try {
    const settings = await ensureEventSettings();
    const data = GetEventInfoResponse.parse(serializeEvent(settings));
    res.json(data);
  } catch (err) {
    req.log.error({ err }, "Failed to fetch event info");
    res.status(500).json({ error: "No se pudo cargar la información del evento." });
  }
});

router.get("/invitations/:code", async (req, res) => {
  const parsedParams = GetInvitationByCodeParams.safeParse(req.params);
  if (!parsedParams.success) {
    res.status(400).json({ error: "Código de invitación inválido." });
    return;
  }

  try {
    const code = parsedParams.data.code.trim().toLowerCase();
    const [guest] = await db
      .select()
      .from(guestsTable)
      .where(sql`lower(${guestsTable.inviteCode}) = ${code}`)
      .limit(1);

    if (!guest) {
      res.status(404).json({ error: "Invitación no encontrada. Verifica tu enlace o código." });
      return;
    }

    const settings = await ensureEventSettings();
    const payload = GetInvitationByCodeResponse.parse({
      guest: serializeGuest(guest),
      event: serializeEvent(settings),
    });
    res.json(payload);
  } catch (err) {
    req.log.error({ err }, "Failed to fetch invitation by code");
    res.status(500).json({ error: "Error al cargar la invitación." });
  }
});

router.post("/invitations/:code/rsvp", async (req, res) => {
  const parsedParams = SubmitGuestRsvpParams.safeParse(req.params);
  const parsedBody = SubmitGuestRsvpBody.safeParse(req.body);
  if (!parsedParams.success || !parsedBody.success) {
    res.status(400).json({ error: "Datos de confirmación inválidos." });
    return;
  }

  try {
    const code = parsedParams.data.code.trim().toLowerCase();
    const [guest] = await db
      .select()
      .from(guestsTable)
      .where(sql`lower(${guestsTable.inviteCode}) = ${code}`)
      .limit(1);

    if (!guest) {
      res.status(404).json({ error: "Invitación no encontrada." });
      return;
    }

    const { status, attendingCount, dietaryNotes, guestMessage, preferredLanguage } =
      parsedBody.data;

    const normalizedCount =
      status === "declined"
        ? 0
        : Math.max(1, Math.min(attendingCount, guest.maxPasses));

    const [updated] = await db
      .update(guestsTable)
      .set({
        rsvpStatus: status,
        attendingCount: normalizedCount,
        dietaryNotes: dietaryNotes ?? guest.dietaryNotes,
        guestMessage: guestMessage ?? guest.guestMessage,
        preferredLanguage: preferredLanguage ?? guest.preferredLanguage,
        respondedAt: new Date(),
      })
      .where(eq(guestsTable.id, guest.id))
      .returning();

    if (!updated) {
      res.status(404).json({ error: "Invitación no encontrada." });
      return;
    }

    const payload = SubmitGuestRsvpResponse.parse(serializeGuest(updated));
    res.json(payload);
  } catch (err) {
    req.log.error({ err }, "Failed to submit RSVP");
    res.status(500).json({ error: "No se pudo guardar tu confirmación." });
  }
});

export default router;
