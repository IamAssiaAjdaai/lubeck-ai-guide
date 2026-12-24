import { AdminAuthorizationError } from "@/lib/admin/authorization.server";
import { CmsContentNotFoundError } from "@/lib/admin/content/repository.server";
import { reportCsvResponse } from "@/lib/partners/report";
import { getAuthorizedPartnerReport } from "@/lib/partners/report.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** CSV of one partner's month for CITYWALK staff (#495). */
export async function GET(request: Request, { params }: Readonly<{ params: Promise<{ id: string }> }>): Promise<Response> {
  try {
    const id = Number((await params).id);
    if (!Number.isSafeInteger(id) || id < 1 || id > 2_147_483_647) throw new CmsContentNotFoundError("Partner");
    const { partner, report } = await getAuthorizedPartnerReport(id, new URL(request.url).searchParams.get("month"));
    return reportCsvResponse(report, partner.slug);
  } catch (error) {
    if (error instanceof AdminAuthorizationError) return Response.json({ error: error.code }, { status: error.status });
    if (error instanceof CmsContentNotFoundError) return Response.json({ error: "Partner not found." }, { status: 404 });
    return Response.json({ error: "The report is temporarily unavailable." }, { status: 503 });
  }
}
