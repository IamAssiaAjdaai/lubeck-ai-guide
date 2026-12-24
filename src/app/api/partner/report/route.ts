import { AdminAuthorizationError } from "@/lib/admin/authorization.server";
import { reportCsvResponse } from "@/lib/partners/report";
import { getPortalReport } from "@/lib/partners/report.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** CSV of the signed-in partner's own month (#495). */
export async function GET(request: Request): Promise<Response> {
  try {
    const { partner, report } = await getPortalReport(new URL(request.url).searchParams.get("month"));
    return reportCsvResponse(report, partner.slug);
  } catch (error) {
    if (error instanceof AdminAuthorizationError) return Response.json({ error: error.code }, { status: error.status });
    return Response.json({ error: "The report is temporarily unavailable." }, { status: 503 });
  }
}
