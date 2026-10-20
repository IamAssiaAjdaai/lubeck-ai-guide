import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  uuid,
  jsonb,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

import { user } from "@/db/authSchema";

function createTimestamps() {
  return {
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  };
}

export const travelerProfiles = pgTable("traveler_profiles", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  preferredLocale: text("preferred_locale").default("en").notNull(),
  ...createTimestamps(),
});

export const travelerGuestLinks = pgTable(
  "traveler_guest_links",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    visitorId: text("visitor_id").notNull(),
    sessionId: text("session_id").notNull(),
    ...createTimestamps(),
  },
  (table) => [
    index("traveler_guest_links_user_id_idx").on(table.userId),
    uniqueIndex("traveler_guest_links_visitor_id_unique").on(table.visitorId),
  ],
);

export type TravelerProfileRow = typeof travelerProfiles.$inferSelect;
export type TravelerGuestLinkRow = typeof travelerGuestLinks.$inferSelect;

export const accountSavedWalks = pgTable("account_saved_walks", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  citySlug: text("city_slug").notNull(),
  fingerprint: text("fingerprint").notNull(),
  route: jsonb("route").$type<import("@citywalk/traveler-core").SavedRoute>().notNull(),
  ...createTimestamps(),
}, table => [uniqueIndex("account_saved_walks_user_route_unique").on(table.userId, table.fingerprint)]);

/**
 * Opaque public links, owned by an account but readable without a session.
 * Public responses must project `route` only — never serialize ownerId.
 */
export const sharedWalkLinks = pgTable("shared_walk_links", {
  id: uuid("id").defaultRandom().primaryKey(),
  ownerId: text("owner_id").notNull(),
  citySlug: text("city_slug").notNull(),
  route: jsonb("route").$type<import("@citywalk/traveler-core").SavedRoute>().notNull(),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  ...createTimestamps(),
}, table => [
  index("shared_walk_links_owner_idx").on(table.ownerId),
  // Match the existing 0026 SQL exactly; these declarations do not add a migration.
  foreignKey({ name: "shared_walk_links_owner_id_fkey", columns: [table.ownerId], foreignColumns: [user.id] }).onDelete("cascade"),
  check("shared_walk_links_route_object_chk", sql`jsonb_typeof(${table.route}) = 'object'`),
]);
