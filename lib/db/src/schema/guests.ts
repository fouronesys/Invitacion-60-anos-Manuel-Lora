import { pgTable, serial, integer, text, timestamp } from "drizzle-orm/pg-core";

export const guestsTable = pgTable("guests", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  inviteCode: text("invite_code").notNull().unique(),
  qrToken: text("qr_token").notNull().unique(),
  phone: text("phone"),
  email: text("email"),
  maxPasses: integer("max_passes").notNull().default(2),
  attendingCount: integer("attending_count").notNull().default(0),
  rsvpStatus: text("rsvp_status").notNull().default("pending"),
  preferredLanguage: text("preferred_language").notNull().default("es"),
  tableName: text("table_name"),
  groupLabel: text("group_label"),
  dietaryNotes: text("dietary_notes"),
  guestMessage: text("guest_message"),
  notes: text("notes"),
  respondedAt: timestamp("responded_at"),
  inviteSentAt: timestamp("invite_sent_at"),
  checkedInAt: timestamp("checked_in_at"),
  checkedInSeats: integer("checked_in_seats").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type GuestRow = typeof guestsTable.$inferSelect;
export type InsertGuest = typeof guestsTable.$inferInsert;
