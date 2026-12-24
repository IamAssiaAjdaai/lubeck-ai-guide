import type { PublicPlaceCard } from "./api/contracts";

/**
 * A walk is free when the server marked every one of its stops as content of an
 * active partner (#499). One other stop, or a stop that is not published any
 * more, makes it an ordinary walk again.
 */
export function isPartnerFreeWalk(
  walk: Readonly<{ visited: readonly string[]; remaining: readonly string[] }> | undefined,
  places: readonly PublicPlaceCard[],
): boolean {
  const stops = walk ? [...walk.visited, ...walk.remaining] : [];
  const free = new Set(places.flatMap((place) => place.freeAccess ? [place.slug] : []));
  return stops.length > 0 && stops.every((slug) => free.has(slug));
}
