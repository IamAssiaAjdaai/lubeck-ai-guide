"use server";

import { revalidatePath } from "next/cache";

import { AdminAuthorizationError } from "@/lib/admin/authorization.server";
import { ProblemReportError } from "@/lib/admin/support/problemReport";
import { resolveProblemReport, submitProblemReport } from "@/lib/admin/support/problemReports.server";
import { DatabaseRateLimitUnavailableError } from "@/lib/databaseRateLimit.server";

export type ReportState = Readonly<{ status: "idle" | "sent" | "error"; message?: string }>;

export async function reportProblemAction(_previous: ReportState, formData: FormData): Promise<ReportState> {
  try {
    await submitProblemReport({ page: formData.get("page"), message: formData.get("message") });
    return { status: "sent" };
  } catch (error) {
    if (error instanceof ProblemReportError) return { status: "error", message: error.message };
    if (error instanceof AdminAuthorizationError) return { status: "error", message: "Sign in again to send a report." };
    if (error instanceof DatabaseRateLimitUnavailableError) return { status: "error", message: "Reports are unavailable right now." };
    throw error;
  }
}

export async function resolveProblemReportAction(id: string) {
  await resolveProblemReport(id);
  revalidatePath("/admin/support");
}
