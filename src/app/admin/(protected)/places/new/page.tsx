import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { createPlaceAction } from "@/app/admin/(protected)/content-actions";
import { AdminFormShell, AdminNotice, PlaceFields } from "@/components/admin/AdminContentForms";
import { AdminPageHeader } from "@/components/admin/AdminContentUi";
import { listAuthorizedCities, listAuthorizedTags } from "@/lib/admin/content/service.server";
import { requireStaff } from "@/lib/admin/authorization.server";
import { withAdminPageAccess } from "@/lib/admin/pageAuthorization.server";
import { hasCityCapability } from "@/lib/admin/permissions";

export default async function NewPlacePage({ searchParams }: { searchParams: Promise<{ error?: string; city?: string }> }) {
  const [query, authorizedCities, tags, admin] = await withAdminPageAccess(Promise.all([searchParams, listAuthorizedCities(), listAuthorizedTags(), requireStaff()]));
  // Only cities where this role may create places; the create action re-checks on the server.
  const cities = authorizedCities.filter((city) => hasCityCapability(admin.staff, city.id, "places:manage"));
  if (cities.length === 0 || (query.city && authorizedCities.some((city) => city.slug === query.city) && !cities.some((city) => city.slug === query.city))) {
    redirect("/admin/unauthorized?reason=capability");
  }
  const selectedCity = query.city ? cities.find((city) => city.slug === query.city) : undefined;
  if (query.city && !selectedCity) notFound();
  const cityName = selectedCity ? (selectedCity.localizations[0]?.name ?? selectedCity.name) : undefined;

  return <section>
    {selectedCity ? <Link className="text-sm font-bold text-primary" href={`/admin/places?city=${selectedCity.slug}`}>← Back to {cityName} places</Link> : null}
    <AdminPageHeader
      description={selectedCity ? `Add a place travelers can discover in ${cityName}. Start with the essentials; you can add media and publishing details next.` : "Add a place travelers can discover. Start with the essentials and save it as a draft."}
      eyebrow={selectedCity ? `${cityName} · Places` : "Places"}
      title="Add place"
    />
    <AdminNotice error={query.error} />
    <AdminFormShell action={createPlaceAction} submitLabel="Save & continue">
      <PlaceFields cities={selectedCity ? [selectedCity] : cities} initialCityId={selectedCity?.id} tags={tags} />
    </AdminFormShell>
  </section>;
}
