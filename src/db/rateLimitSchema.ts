import {
  index,
  integer,
  jsonb,
  uniqueIndex,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

export const rateLimitEventsTable = pgTable(
  "rate_limit_events",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    scope: text("scope").notNull(),
    identifierHash: text("identifier_hash").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    requestKey: text("request_key"),
    requestDigest: text("request_digest"),
    leaseUntil: timestamp("lease_until", { withTimezone: true }),
    response: jsonb("response").$type<Record<string, unknown>>(),
  },
  (table) => [
    index("rate_limit_events_scope_identifier_created_idx").on(
      table.scope,
      table.identifierHash,
      table.createdAt,
    ),
    uniqueIndex("rate_limit_events_request_idx").on(table.scope, table.identifierHash, table.requestKey),
    index("rate_limit_events_created_at_idx").on(table.createdAt),
  ],
);

export type RateLimitEventRow = typeof rateLimitEventsTable.$inferSelect;
