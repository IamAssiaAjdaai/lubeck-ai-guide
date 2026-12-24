import Link from "next/link";
import { notFound } from "next/navigation";

import { PartnerReportView } from "@/components/partner/PartnerReportView";
import { CmsContentNotFoundError } from "@/lib/admin/content/repository.server";
import { withAdminPageAccess } from "@/lib/admin/pageAuthorization.server";
import { getAuthorizedPartnerReport } from "@/lib/partners/report.server";

export default async function AdminPartnerReportPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ month?: string | string[] }>;
}) {
  const [{ id: rawId }, { month }] = await Promise.all([params, searchParams]);
  const id = Number(rawId);
  if (!Number.isSafeInteger(id) || id < 1) notFound();
  const { partner, report } = await withAdminPageAccess(getAuthorizedPartnerReport(id, month)).catch((error: unknown) => {
    if (error instanceof CmsContentNotFoundError) notFound();
    throw error;
  });
  return <section>
    <Link className="no-print mb-4 inline-block text-sm font-bold text-primary" href={`/admin/partners/${id}`}>← Back to {partner.name}</Link>
    <PartnerReportView csvPath={`/api/admin/partners/${id}/report`} partnerName={partner.name} report={report} />
  </section>;
}
