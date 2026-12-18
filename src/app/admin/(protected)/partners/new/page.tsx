import { redirect } from "next/navigation";

import { createPartnerAction } from "@/app/admin/(protected)/partners/actions";
import { AdminFormShell, AdminNotice } from "@/components/admin/AdminContentForms";
import { AdminPageHeader } from "@/components/admin/AdminContentUi";
import { PartnerFields } from "@/components/admin/PartnerFields";
import { requireStaff } from "@/lib/admin/authorization.server";
import { listAuthorizedCities } from "@/lib/admin/content/service.server";
import { withAdminPageAccess } from "@/lib/admin/pageAuthorization.server";
import { hasCityCapability } from "@/lib/admin/permissions";

export default async function NewPartnerPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const [query, authorizedCities, admin] = await withAdminPageAccess(Promise.all([searchParams, listAuthorizedCities(), requireStaff()]));
  // The create action checks the city again on the server.
  const cities = authorizedCities.filter(({ id }) => hasCityCapability(admin.staff, id, "partners:manage"));
  if (cities.length === 0) redirect("/admin/unauthorized?reason=capability");
  return <section>
    <AdminPageHeader description="Save the profile as a draft. You can add the logo, places and walks next." eyebrow="Partners" title="Add partner" />
    <AdminNotice error={query.error} />
    <AdminFormShell action={createPartnerAction} submitLabel="Save & continue">
      <PartnerFields cities={cities} />
    </AdminFormShell>
  </section>;
}
