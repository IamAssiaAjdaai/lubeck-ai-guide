import { calculateDistanceMeters } from "@citywalk/traveler-core";
import { cityLaunches } from "@citywalk/traveler-core/cityAvailability";

/** A traveler counts as "in" a city within this straight-line distance of its centre. */
export const CITY_RADIUS_METERS = 30_000;

export type LocatedCity = { slug: string; name: string; available: boolean };

/** The closest known city when the traveler is inside its radius; undefined when elsewhere. */
export function cityAtLocation(point: { lat: number; lng: number }): LocatedCity | undefined {
  let best: { slug: string; meters: number } | undefined;
  for (const [slug, city] of Object.entries(cityLaunches)) {
    const meters = calculateDistanceMeters(point, city.coordinates);
    if (meters !== undefined && meters <= CITY_RADIUS_METERS && (!best || meters < best.meters)) best = { slug, meters };
  }
  return best ? { slug: best.slug, name: cityLaunches[best.slug].name, available: cityLaunches[best.slug].status === "available" } : undefined;
}
