import { redirect } from "next/navigation";

import { AdminFormShell, AdminNotice, CityFields } from "@/components/admin/AdminContentForms";
import { AdminPageHeader } from "@/components/admin/AdminContentUi";
import { createCityAction } from "@/app/admin/(protected)/content-actions";
import { requireStaff } from "@/lib/admin/authorization.server";
import { withAdminPageAccess } from "@/lib/admin/pageAuthorization.server";
import { canCreateCity } from "@/lib/admin/permissions";

export default async function NewCityPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const [{ error }, admin] = await withAdminPageAccess(Promise.all([searchParams, requireStaff()]));
  // Staff who cannot create a city ask for one instead of filling a form that can only fail.
  if (!canCreateCity(admin.staff)) redirect("/admin/cities/request");
  return <section>
    <AdminPageHeader description="Create a city draft and its first explicitly authored localization." eyebrow="Cities" title="New city" />
    <AdminNotice error={error} />
    <AdminFormShell action={createCityAction} submitLabel="Save city draft"><CityFields /></AdminFormShell>
  </section>;
}
