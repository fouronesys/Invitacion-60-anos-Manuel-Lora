import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { db, eventSettingsTable, type EventSettingsRow, type GuestRow } from "@workspace/db";
import { hashPin } from "./auth";

export const DEFAULT_ADMIN_PIN = "602027";

export interface ScheduleItemRecord {
  time: string;
  titleEs: string;
  titleEn: string;
  detailEs: string | null;
  detailEn: string | null;
}

export const DEFAULT_SCHEDULE: ScheduleItemRecord[] = [
  {
    time: "7:30 P.M.",
    titleEs: "Cóctel de bienvenida",
    titleEn: "Welcome Cocktail",
    detailEs: "Recepción en Salón Summa con selección de whiskys y música en vivo.",
    detailEn: "Reception at Salón Summa with curated whiskies and live music.",
  },
  {
    time: "8:30 P.M.",
    titleEs: "Cena de celebración",
    titleEn: "Celebration Dinner",
    detailEs: "Servicio de cena y maridaje en honor a Manuel.",
    detailEn: "Dinner service and pairings in honor of Manuel.",
  },
  {
    time: "10:00 P.M.",
    titleEs: "Brindis por los 60 años",
    titleEn: "60th Birthday Toast",
    detailEs: "Palabras, brindis y corte del pastel.",
    detailEn: "Speeches, toast, and cake cutting.",
  },
  {
    time: "10:30 P.M.",
    titleEs: "Barra de whisky, cigarros y celebración",
    titleEn: "Whisky Bar, Cigars & Celebration",
    detailEs: "Lounge de cigarros artesanales, tragos y baile hasta el cierre.",
    detailEn: "Hand-rolled cigar lounge, spirits, and dancing into the night.",
  },
];

export const DEFAULT_DRESS_NOTE_ES =
  "Sugerimos tonos oscuros, madera, tierra, champán o negro para armonizar con la velada.";
export const DEFAULT_DRESS_NOTE_EN =
  "Dark tones, wood hues, earth, champagne, or black are suggested to match the evening.";
export const DEFAULT_GIFT_NOTE_ES =
  "Su presencia y buenos deseos son el mejor regalo para celebrar estos 60 años juntos.";
export const DEFAULT_GIFT_NOTE_EN =
  "Your presence and warm wishes are the greatest gift as we celebrate 60 wonderful years.";
export const DEFAULT_RSVP_NOTE_ES = "Favor confirme antes del 4 de enero 2027.";
export const DEFAULT_RSVP_NOTE_EN = "Please confirm by January 4, 2027.";

const OFFICIAL_HOTEL_URL =
  "https://www.marriott.com/event-reservations/reservation-link.mi?id=1796931157637&key=GRP&app=resvlink&_branch_match_id=1479106307519577118&_branch_referrer=H4sIAAAAAAAAA8soKSkottLXTywo0MtNLCrKzC8p0UvOz9UvSi3OyczLts9MsTU0tzSzNDY0NDU3MzZXy06ttHUPClBLLCiwLUotLgOpUqsrSk1LLSrKzEuPTyrKLy9OLbJ1zijKz00FAHyZ2RBgAAAA&inventoryMissing=true";

export async function ensureEventSettings(): Promise<EventSettingsRow> {
  const existing = await db
    .select()
    .from(eventSettingsTable)
    .where(eq(eventSettingsTable.id, 1))
    .limit(1);

  if (existing[0]) {
    return existing[0];
  }

  const [created] = await db
    .insert(eventSettingsTable)
    .values({
      id: 1,
      honoreeName: "Manuel Lora",
      milestoneAge: 60,
      eventDateIso: "2027-01-09T19:30:00-04:00",
      venueName: "Salón Summa, Centro de Convenciones de UTESA",
      venueCity: "Santiago",
      venueMapUrl:
        "https://www.google.com/maps/search/?api=1&query=Centro+de+Convenciones+y+Cultura+Dominicana+UTESA&query_place_id=ChIJFYjUN17PsY4RXL5aO4d0h8c",
      hotelName: "Marriott",
      hotelBookingUrl: OFFICIAL_HOTEL_URL,
      organizerName: "Lissette Fermin Eventos",
      organizerWhatsappUrl: "https://wa.me/message/I6RFZJUNKA6RA1?src=qr",
      dressCodeEs: "Traje Cóctel Formal",
      dressCodeEn: "Formal Cocktail Attire",
      dressCodeNoteEs: DEFAULT_DRESS_NOTE_ES,
      dressCodeNoteEn: DEFAULT_DRESS_NOTE_EN,
      giftNoteEs: DEFAULT_GIFT_NOTE_ES,
      giftNoteEn: DEFAULT_GIFT_NOTE_EN,
      scheduleJson: JSON.stringify(DEFAULT_SCHEDULE),
      themeEs: "Madera, Whisky y Cigarros",
      themeEn: "Wood, Whisky & Cigars",
      rsvpDeadline: "2027-01-04",
      rsvpNoteEs: DEFAULT_RSVP_NOTE_ES,
      rsvpNoteEn: DEFAULT_RSVP_NOTE_EN,
      welcomeMessageEs:
        "Con inmensa alegría te invitamos a brindar y celebrar los 60 años de Manuel Lora en una velada inolvidable.",
      welcomeMessageEn:
        "With great joy, we invite you to raise a glass and celebrate Manuel Lora's 60th birthday on an unforgettable evening.",
      adminPinHash: hashPin(DEFAULT_ADMIN_PIN),
      hasCustomPin: false,
    })
    .onConflictDoNothing()
    .returning();

  if (created) {
    return created;
  }

  const [fetched] = await db
    .select()
    .from(eventSettingsTable)
    .where(eq(eventSettingsTable.id, 1))
    .limit(1);

  if (!fetched) {
    throw new Error("Failed to initialize event settings");
  }
  return fetched;
}

function parseSchedule(raw: string | null | undefined): ScheduleItemRecord[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.time === "string" && typeof item.titleEs === "string")
      .map((item) => ({
        time: String(item.time),
        titleEs: String(item.titleEs),
        titleEn: String(item.titleEn || item.titleEs),
        detailEs: item.detailEs ? String(item.detailEs) : null,
        detailEn: item.detailEn ? String(item.detailEn) : null,
      }));
  } catch {
    return [];
  }
}

export function serializeEvent(row: EventSettingsRow) {
  return {
    honoreeName: row.honoreeName,
    milestoneAge: row.milestoneAge,
    eventDateIso: row.eventDateIso,
    venueName: row.venueName,
    venueCity: row.venueCity,
    venueMapUrl: row.venueMapUrl,
    hotelName: row.hotelName,
    hotelBookingUrl: row.hotelBookingUrl,
    organizerName: row.organizerName,
    organizerWhatsappUrl: row.organizerWhatsappUrl,
    dressCodeEs: row.dressCodeEs,
    dressCodeEn: row.dressCodeEn,
    dressCodeNoteEs: row.dressCodeNoteEs ?? null,
    dressCodeNoteEn: row.dressCodeNoteEn ?? null,
    giftNoteEs: row.giftNoteEs ?? null,
    giftNoteEn: row.giftNoteEn ?? null,
    schedule: parseSchedule(row.scheduleJson),
    themeEs: row.themeEs,
    themeEn: row.themeEn,
    rsvpDeadline: row.rsvpDeadline ?? null,
    rsvpNoteEs: row.rsvpNoteEs ?? null,
    rsvpNoteEn: row.rsvpNoteEn ?? null,
    welcomeMessageEs: row.welcomeMessageEs,
    welcomeMessageEn: row.welcomeMessageEn,
  };
}

export function serializeGuest(row: GuestRow) {
  const status =
    row.rsvpStatus === "confirmed" || row.rsvpStatus === "declined"
      ? row.rsvpStatus
      : "pending";
  const lang = row.preferredLanguage === "en" ? "en" : "es";

  return {
    id: row.id,
    name: row.name,
    inviteCode: row.inviteCode,
    qrToken: row.qrToken,
    phone: row.phone ?? null,
    email: row.email ?? null,
    maxPasses: row.maxPasses,
    attendingCount: row.attendingCount,
    rsvpStatus: status as "pending" | "confirmed" | "declined",
    preferredLanguage: lang as "es" | "en",
    tableName: row.tableName ?? null,
    groupLabel: row.groupLabel ?? null,
    dietaryNotes: row.dietaryNotes ?? null,
    guestMessage: row.guestMessage ?? null,
    notes: row.notes ?? null,
    respondedAt: row.respondedAt ? row.respondedAt.toISOString() : null,
    inviteSentAt: row.inviteSentAt ? row.inviteSentAt.toISOString() : null,
    checkedInAt: row.checkedInAt ? row.checkedInAt.toISOString() : null,
    checkedInSeats: row.checkedInSeats,
    createdAt: row.createdAt.toISOString(),
  };
}

export function generateInviteCode(name: string): string {
  const slug = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 14);
  const suffix = crypto.randomBytes(2).toString("hex");
  return slug ? `${slug}-${suffix}` : `inv-${crypto.randomBytes(3).toString("hex")}`;
}

export function generateQrToken(): string {
  return `ML60-QR-${crypto.randomBytes(6).toString("hex").toUpperCase()}`;
}
