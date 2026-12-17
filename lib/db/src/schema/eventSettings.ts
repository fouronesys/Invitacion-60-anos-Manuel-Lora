import { pgTable, integer, text, boolean, timestamp } from "drizzle-orm/pg-core";

export const eventSettingsTable = pgTable("event_settings", {
  id: integer("id").primaryKey().default(1),
  honoreeName: text("honoree_name").notNull(),
  milestoneAge: integer("milestone_age").notNull().default(60),
  eventDateIso: text("event_date_iso").notNull(),
  venueName: text("venue_name").notNull(),
  venueCity: text("venue_city").notNull(),
  venueMapUrl: text("venue_map_url").notNull(),
  hotelName: text("hotel_name").notNull(),
  hotelBookingUrl: text("hotel_booking_url").notNull(),
  organizerName: text("organizer_name").notNull(),
  organizerWhatsappUrl: text("organizer_whatsapp_url").notNull(),
  dressCodeEs: text("dress_code_es").notNull(),
  dressCodeEn: text("dress_code_en").notNull(),
  dressCodeNoteEs: text("dress_code_note_es"),
  dressCodeNoteEn: text("dress_code_note_en"),
  giftNoteEs: text("gift_note_es"),
  giftNoteEn: text("gift_note_en"),
  scheduleJson: text("schedule_json").notNull().default("[]"),
  themeEs: text("theme_es").notNull(),
  themeEn: text("theme_en").notNull(),
  rsvpDeadline: text("rsvp_deadline"),
  rsvpNoteEs: text("rsvp_note_es"),
  rsvpNoteEn: text("rsvp_note_en"),
  welcomeMessageEs: text("welcome_message_es").notNull(),
  welcomeMessageEn: text("welcome_message_en").notNull(),
  adminPinHash: text("admin_pin_hash").notNull(),
  hasCustomPin: boolean("has_custom_pin").notNull().default(false),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export type EventSettingsRow = typeof eventSettingsTable.$inferSelect;
export type InsertEventSettings = typeof eventSettingsTable.$inferInsert;
