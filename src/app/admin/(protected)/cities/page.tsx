import { Info } from "lucide-react";

import { AdminNotice } from "@/components/admin/AdminContentForms";
import { AdminPageHeader } from "@/components/admin/AdminContentUi";
import { CityCard, NewCityCard } from "@/components/admin/AdminDashboardUi";
import { formatRole } from "@/components/admin/AdminShell";
import { requireStaff } from "@/lib/admin/authorization.server";
import { getAuthorizedDashboardOverview } from "@/lib/admin/dashboard/overview.server";
import { withAdminPageAccess } from "@/lib/admin/pageAuthorization.server";
import { canCreateCity, hasCapabilityInSomeCity } from "@/lib/admin/permissions";

export default async function CitiesPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const admin = await withAdminPageAccess(requireStaff());
  const overview = await withAdminPageAccess(getAuthorizedDashboardOverview(admin.staff));
  const canCreate = canCreateCity(admin.staff);
  const canEditPlaces = hasCapabilityInSomeCity(admin.staff, "places:manage");
  const canPublish = hasCapabilityInSomeCity(admin.staff, "publishing:publish");

  return (
    <section>
      <AdminPageHeader
        actionHref={canCreate ? "/admin/cities/new" : "/admin/cities/request"}
        actionLabel={canCreate ? "Add city" : "Request a city"}
        description="Open a city workspace to manage its places, walks, media, languages and marketing."
        eyebrow="Your cities"
        title="Cities"
      />
      <AdminNotice error={error} />

      <div className="mt-6 grid grid-cols-[repeat(auto-fill,minmax(18rem,1fr))] gap-5">
        {overview.cities.map((city) => <CityCard city={city} key={city.id} />)}
        <NewCityCard canCreate={canCreate} />
      </div>

      {canCreate ? null : (
        <p className="mt-6 flex items-start gap-3 rounded-2xl border border-border bg-white px-5 py-4 text-sm leading-6 text-text-secondary">
          <Info aria-hidden="true" className="mt-0.5 shrink-0 text-primary" size={18} />
          <span>
            You are signed in as <strong className="text-text-primary">{formatRole(admin.staff.role)}</strong>.{" "}
            {canEditPlaces ? "You can add and edit places, walks and media in your cities." : "You can open your cities’ content."}{" "}
            {canPublish ? "You can review and publish changes." : "Reviewers publish your changes."}
          </span>
        </p>
      )}
    </section>
  );
}
