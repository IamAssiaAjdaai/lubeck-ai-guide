import "server-only";

import { and, desc, eq, isNull } from "drizzle-orm";

import { getDb } from "@/db/client";
import { staffProblemReports, user } from "@/db/authSchema";
import { requireAdminCapability, requireStaff } from "@/lib/admin/authorization.server";
import { ProblemReportError, sanitizeReportPage, validateReportMessage } from "@/lib/admin/support/problemReport";
import { consumeDatabaseRateLimit } from "@/lib/databaseRateLimit.server";

/** Super admins only: the capability no other role has. */
const INBOX_CAPABILITY = "staff:manage_super_admin" as const;

export async function submitProblemReport(input: Readonly<{ page: unknown; message: unknown }>) {
  const context = await requireStaff();
  const message = validateReportMessage(input.message);
  const pagePath = sanitizeReportPage(input.page);
  const limit = await consumeDatabaseRateLimit({
    scope: "admin-problem-report",
    identifier: context.user.id,
    maxRequests: 5,
    windowMs: 10 * 60 * 1_000,
  });
  if (!limit.success) throw new ProblemReportError("You have sent several reports just now. Try again in a few minutes.");
  await getDb().insert(staffProblemReports).values({ reporterUserId: context.user.id, pagePath, message });
}

export async function listOpenProblemReports() {
  await requireAdminCapability(INBOX_CAPABILITY);
  return getDb()
    .select({
      id: staffProblemReports.id,
      pagePath: staffProblemReports.pagePath,
      message: staffProblemReports.message,
      createdAt: staffProblemReports.createdAt,
      reporterName: user.name,
    })
    .from(staffProblemReports)
    .leftJoin(user, eq(user.id, staffProblemReports.reporterUserId))
    .where(isNull(staffProblemReports.resolvedAt))
    .orderBy(desc(staffProblemReports.createdAt))
    .limit(100);
}

export async function resolveProblemReport(id: unknown) {
  const context = await requireAdminCapability(INBOX_CAPABILITY);
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) throw new ProblemReportError("Unknown report.");
  await getDb()
    .update(staffProblemReports)
    .set({ resolvedAt: new Date(), resolvedByUserId: context.user.id })
    .where(and(eq(staffProblemReports.id, id), isNull(staffProblemReports.resolvedAt)));
}
