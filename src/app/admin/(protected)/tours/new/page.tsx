import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { createTourAction } from "@/app/admin/(protected)/content-actions";
import { AdminFormShell, AdminNotice, TourFields } from "@/components/admin/AdminContentForms";
import { AdminPageHeader } from "@/components/admin/AdminContentUi";
import { listAuthorizedCities, listAuthorizedPlaces } from "@/lib/admin/content/service.server";
import { requireStaff } from "@/lib/admin/authorization.server";
import { withAdminPageAccess } from "@/lib/admin/pageAuthorization.server";
import { hasCityCapability } from "@/lib/admin/permissions";

export default async function NewTourPage({ searchParams }: { searchParams: Promise<{ error?: string; city?: string }> }) {
  const [query, authorizedCities, places, admin] = await withAdminPageAccess(Promise.all([searchParams, listAuthorizedCities(), listAuthorizedPlaces(), requireStaff()]));
  // Only cities where this role may create tours; the create action re-checks on the server.
  const cities = authorizedCities.filter((city) => hasCityCapability(admin.staff, city.id, "tours:manage"));
  if (cities.length === 0 || (query.city && authorizedCities.some((city) => city.slug === query.city) && !cities.some((city) => city.slug === query.city))) {
    redirect("/admin/unauthorized?reason=capability");
  }
  const selectedCity = query.city ? cities.find((city) => city.slug === query.city) : undefined;
  if (query.city && !selectedCity) notFound();
  const cityName = selectedCity ? (selectedCity.localizations[0]?.name ?? selectedCity.name) : undefined;
  const availablePlaces = selectedCity ? places.filter((place) => place.cityId === selectedCity.id) : places;

  return <section>
    {selectedCity ? <Link className="text-sm font-bold text-primary" href={`/admin/tours?city=${selectedCity.slug}`}>← Back to {cityName} walks</Link> : null}
    <AdminPageHeader
      description={selectedCity ? `Build a walk in ${cityName} by choosing trusted places and putting them in the right order.` : "Build a city walk by choosing places and arranging the stops."}
      eyebrow={selectedCity ? `${cityName} · Walks` : "Walks"}
      title="Create walk"
    />
    <AdminNotice error={query.error} />
    <AdminFormShell action={createTourAction} submitLabel="Save & continue">
      <TourFields cities={selectedCity ? [selectedCity] : cities} initialCityId={selectedCity?.id} places={availablePlaces} />
    </AdminFormShell>
  </section>;
}
