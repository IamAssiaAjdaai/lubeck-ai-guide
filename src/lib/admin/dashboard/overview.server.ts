import "server-only";

import { inArray } from "drizzle-orm";

import { getDb } from "@/db/client";
import { placeMediaTable } from "@/db/schema";
import {
  listAuthorizedCities,
  listAuthorizedPlaces,
  listAuthorizedTours,
} from "@/lib/admin/content/service.server";
import { buildDashboardOverview } from "@/lib/admin/dashboard/overview";
import { hasActiveStaffCapability, type StaffAccess } from "@/lib/admin/permissions";

/** Overview for the signed-in staff member; every list is scope-filtered server-side. */
export async function getAuthorizedDashboardOverview(staff: StaffAccess) {
  // Each list re-checks its own capability; roles without one simply get no rows.
  const [cities, places, tours] = await Promise.all([
    listAuthorizedCities(),
    hasActiveStaffCapability(staff, "places:view") ? listAuthorizedPlaces() : [],
    hasActiveStaffCapability(staff, "tours:view") ? listAuthorizedTours() : [],
  ]);
  const placeIds = places.map(({ id }) => id);
  const withImage = placeIds.length === 0
    ? []
    : await getDb()
      .selectDistinct({ placeId: placeMediaTable.placeId })
      .from(placeMediaTable)
      .where(inArray(placeMediaTable.placeId, placeIds));
  return buildDashboardOverview({
    cities,
    places,
    tours,
    placeIdsWithImage: new Set(withImage.map(({ placeId }) => placeId)),
  });
}
