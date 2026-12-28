import { index, pgTable, smallint, text, timestamp, uuid } from "drizzle-orm/pg-core";

/**
 * Traveler feedback sent from the app. Deliberately holds no account id, IP
 * address or device id: a row is a message, never a person. `screen`,
 * `appVersion` and `platform` are only stored when the traveler leaves the
 * "include the screen I was on" box ticked.
 */
export const appFeedbackTable = pgTable(
  "app_feedback",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    /** walk_plan | map | guide | places | city_pass | other */
    area: text("area").notNull(),
    /** 1-5, optional. */
    rating: smallint("rating"),
    message: text("message").notNull(),
    locale: text("locale"),
    screen: text("screen"),
    appVersion: text("app_version"),
    platform: text("platform"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("app_feedback_created_at_idx").on(table.createdAt)],
);
