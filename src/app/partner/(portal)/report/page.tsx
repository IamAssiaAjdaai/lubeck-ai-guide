import Link from "next/link";

import { PartnerReportView } from "@/components/partner/PartnerReportView";
import { withPartnerPageAccess } from "@/lib/admin/pageAuthorization.server";
import { getPortalReport } from "@/lib/partners/report.server";

export default async function PartnerReportPage({ searchParams }: { searchParams: Promise<{ month?: string | string[] }> }) {
  const { partner, report } = await withPartnerPageAccess(getPortalReport((await searchParams).month));
  return <div className="max-w-4xl">
    <Link className="no-print mb-4 inline-block text-sm font-bold text-primary" href="/partner">← Back to your page</Link>
    <PartnerReportView csvPath="/api/partner/report" partnerName={partner.name} report={report} />
  </div>;
}
