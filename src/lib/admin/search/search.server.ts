import "server-only";

import { listAuthorizedCities, listAuthorizedPlaces, listAuthorizedTours } from "@/lib/admin/content/service.server";
import { hasActiveStaffCapability, type StaffAccess } from "@/lib/admin/permissions";
import { searchAdminContent } from "@/lib/admin/search/search";
import { listAuthorizedMediaAssets } from "@/lib/media/service.server";

/** Every list is re-filtered by the viewer's server-side scope and capabilities. */
export async function searchAuthorizedAdminContent(staff: StaffAccess, query: string) {
  const [cities, places, tours, media] = await Promise.all([
    listAuthorizedCities(),
    hasActiveStaffCapability(staff, "places:view") ? listAuthorizedPlaces() : [],
    hasActiveStaffCapability(staff, "tours:view") ? listAuthorizedTours() : [],
    hasActiveStaffCapability(staff, "media:view") ? listAuthorizedMediaAssets() : [],
  ]);
  const cityNames = new Map(cities.map((city) => [
    city.id,
    (city.localizations.find(({ locale }) => locale === "en") ?? city.localizations[0])?.name ?? city.name,
  ]));
  return searchAdminContent(query, { cityNames, places, tours, media });
}
