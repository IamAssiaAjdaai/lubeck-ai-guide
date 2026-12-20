import { routePreviewCopy } from "./routePreviewCopy";

import { publishedRouteTiming } from "@citywalk/traveler-core";
import type { PublicTour } from "./api/contracts";

export { publishedRouteTiming };

/** Time at stops and number of stops, also for a City Pass walk whose route is still locked. */
export function publishedRouteSize(tour: PublicTour): Readonly<{ visitMinutes?: number; stopCount: number }> {
  return tour.stops.length === 0 && tour.cityPass ? tour.cityPass
    : { visitMinutes: publishedRouteTiming(tour).visitMinutes, stopCount: tour.stops.length };
}

export function publishedVisitTimeLabel(visitMinutes: number | undefined, locale: string) {
  const copy = routePreviewCopy(locale);
  return visitMinutes === undefined
    ? copy.visitsUnknown
    : copy.visits.replace("{minutes}", String(visitMinutes));
}
