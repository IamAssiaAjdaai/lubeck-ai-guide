import Link from "next/link";

import { createPartnerPlaceAction } from "@/app/partner/actions";
import { AdminFormShell } from "@/components/admin/AdminContentForms";
import { PartnerPlaceFields } from "@/components/partner/PartnerPlaceFields";
import { PortalNotice } from "@/components/partner/PartnerPortalUi";
import { withPartnerPageAccess } from "@/lib/admin/pageAuthorization.server";
import { requirePartnerEditor } from "@/lib/partners/access.server";

export default async function NewPartnerPlacePage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const [query] = await Promise.all([searchParams, withPartnerPageAccess(requirePartnerEditor())]);
  return <>
    <Link className="text-sm font-bold text-primary" href="/partner">← Back to your page</Link>
    <h1 className="mt-3 text-3xl font-extrabold tracking-tight">Add place</h1>
    <p className="mt-2 text-sm text-text-secondary">This creates a draft in English. You can add other languages and photos after saving.</p>
    <PortalNotice error={query.error} />
    <AdminFormShell action={createPartnerPlaceAction} submitLabel="Save draft">
      <PartnerPlaceFields locale="en" />
    </AdminFormShell>
  </>;
}
