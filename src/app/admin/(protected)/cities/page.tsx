import { ArrowRight, Building2, Plus } from "lucide-react";
import Link from "next/link";

import { AdminNotice } from "@/components/admin/AdminContentForms";
import { AdminPageHeader, EmptyContent, StatusBadge } from "@/components/admin/AdminContentUi";
import { listAuthorizedCities } from "@/lib/admin/content/service.server";
import { requireStaff } from "@/lib/admin/authorization.server";
import { withAdminPageAccess } from "@/lib/admin/pageAuthorization.server";
import { canCreateCity } from "@/lib/admin/permissions";

export default async function CitiesPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const [cities, admin] = await withAdminPageAccess(Promise.all([listAuthorizedCities(), requireStaff()]));
  const canCreate = canCreateCity(admin.staff);

  return (
    <section>
      <AdminPageHeader
        actionHref={canCreate ? "/admin/cities/new" : "/admin/cities/request"}
        actionLabel={canCreate ? "Add city" : "Request a city"}
        description="Choose a city first. Everything you manage in the CMS lives inside its city workspace."
        eyebrow="CITYWALK CMS"
        title="Cities"
      />
      <AdminNotice error={error} />

      {cities.length === 0 ? (
        <EmptyContent>No cities are available in your staff scope.</EmptyContent>
      ) : (
        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {cities.map((city) => (
            <Link className="surface-card group p-6 transition hover:border-primary/30 hover:shadow-md" href={`/admin/cities/${city.id}`} key={city.id}>
              <div className="flex items-start justify-between gap-4">
                <span className="rounded-2xl bg-primary/10 p-3 text-primary"><Building2 aria-hidden="true" size={22} /></span>
                <StatusBadge status={city.publicationStatus} />
              </div>
              <h2 className="mt-5 text-xl font-extrabold">{city.localizations[0]?.name ?? city.name}</h2>
              <p className="mt-1 text-sm text-text-secondary">{city.placeCount} places · {city.tourCount} walks · {city.localizations.length} languages</p>
              <p className="mt-5 flex items-center gap-2 text-sm font-bold text-primary">Open workspace <ArrowRight aria-hidden="true" size={16} /></p>
            </Link>
          ))}
          <Link className="surface-card border-dashed p-6 transition hover:border-primary/30" href={canCreate ? "/admin/cities/new" : "/admin/cities/request"}>
            <Plus aria-hidden="true" className="text-primary" size={22} />
            <h2 className="mt-5 text-lg font-extrabold">{canCreate ? "Add another city" : "Request a city"}</h2>
            <p className="mt-1 text-sm text-text-secondary">{canCreate ? "Create a new city workspace." : "Ask a super admin to open a new city workspace."}</p>
          </Link>
        </div>
      )}
    </section>
  );
}
