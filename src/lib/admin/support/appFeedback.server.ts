import "server-only";

import { desc } from "drizzle-orm";

import { getDb } from "@/db/client";
import { appFeedbackTable } from "@/db/feedbackSchema";
import { requireAdminCapability } from "@/lib/admin/authorization.server";

/** Super admins only, like the staff problem-report inbox. */
const INBOX_CAPABILITY = "staff:manage_super_admin" as const;
const LIMIT = 100;

/** Newest traveler feedback. Rows hold no account, IP or device id by design. */
export async function listRecentAppFeedback() {
  await requireAdminCapability(INBOX_CAPABILITY);
  return getDb()
    .select({
      id: appFeedbackTable.id,
      area: appFeedbackTable.area,
      rating: appFeedbackTable.rating,
      message: appFeedbackTable.message,
      locale: appFeedbackTable.locale,
      screen: appFeedbackTable.screen,
      appVersion: appFeedbackTable.appVersion,
      platform: appFeedbackTable.platform,
      createdAt: appFeedbackTable.createdAt,
    })
    .from(appFeedbackTable)
    .orderBy(desc(appFeedbackTable.createdAt))
    .limit(LIMIT);
}

export const FEEDBACK_AREA_LABELS: Readonly<Record<string, string>> = {
  walk_plan: "Walk plan",
  map: "Map",
  guide: "Guide",
  places: "Places",
  city_pass: "City Pass",
  other: "Something else",
};
