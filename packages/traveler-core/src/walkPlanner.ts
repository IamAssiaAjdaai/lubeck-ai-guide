import { calculateDistanceMeters, estimateWalkingMinutes } from "./distance";
import { orderSelectedPlaces } from "./selectedWalkOrder";
import { buildPersonalizedTour, isEligibleTourPlace, type TourBuilderPlace } from "./tourBuilder";
import type { TourPreferences } from "./tourPreferences";
export type Point = { lat: number; lng: number };

/**
 * A stop on a walk is a look, a story and a photo, not a full museum visit (#500).
 * Counting a place's whole visit time made a 60-minute walk hold only one or two
 * stops; capping it lets the stop count grow with the walk's duration.
 */
export const WALK_STOP_MAX_MINUTES = 15;
/** Streets are not straight lines: pedestrian routes run about 30% longer (#500). */
export const WALK_DETOUR_FACTOR = 1.3;

export function walkStopMinutes(place: Readonly<{ durationMinutes: number }>): number {
  return Math.min(Math.max(place.durationMinutes, 0), WALK_STOP_MAX_MINUTES);
}
/** Estimated street distance between two points, from the straight line. */
export function walkLegMeters(from: Point, to: Point): number | undefined {
  const meters = calculateDistanceMeters(from, to);
  return meters === undefined ? undefined : meters * WALK_DETOUR_FACTOR;
}
export const interestTags = {
  history: ["history"],
  architecture: ["architecture"],
  "hidden-gems": ["hidden-gem"],
  nature: ["nature", "park", "garden"],
  food: ["food", "cafe", "restaurant", "local-food"],
  culture: ["culture", "museum", "art"],
  family: ["family"],
} as const;
export type Interest = keyof typeof interestTags;
export type WalkSettings = {
  minutes: number;
  deadline?: number;
  start: Point;
  finish?: Point;
  interests: Interest[];
  categories?: string[];
  /** Explicit user-picked places must remain constraints during regeneration. */
  selectedPlaceSlugs?: string[];
  walking: "easy" | "balanced" | "long";
};
export type WalkRoute<T extends TourBuilderPlace> = {
  places: T[];
  distance: number;
  walkingMinutes: number;
  visitMinutes: number;
  minutes: number;
  finish: Point | undefined;
};
export function interestScore(place: TourBuilderPlace, interests: Interest[]) {
  return interests.reduce(
    (score, key) =>
      score +
      Number(interestTags[key].some((tag) => place.tags?.includes(tag))),
    0,
  );
}
export function measureWalk<T extends TourBuilderPlace>(
  places: T[],
  start: Point,
  finish?: Point,
): WalkRoute<T> {
  let current = start,
    distance = 0,
    walkingMinutes = 0,
    visitMinutes = 0;
  for (const point of [
    ...places.map((place) => place.coordinates),
    ...(finish ? [finish] : []),
  ]) {
    const leg = walkLegMeters(current, point);
    if (leg === undefined) throw new Error("Invalid route coordinates");
    distance += leg;
    walkingMinutes += estimateWalkingMinutes(leg) ?? 0;
    current = point;
  }
  for (const place of places) visitMinutes += walkStopMinutes(place);
  return {
    places,
    distance,
    walkingMinutes,
    visitMinutes,
    minutes: visitMinutes + walkingMinutes,
    finish,
  };
}
export function buildWalk<T extends TourBuilderPlace>(
  places: readonly T[],
  settings: WalkSettings,
  now = Date.now(),
): WalkRoute<T> {
  const steps = buildWalkSteps(places, settings, now);
  let result = steps.next();
  while (!result.done) result = steps.next();
  return result.value;
}

export type WalkBuildStage = "matching" | "checking" | "fitting" | "choosing";

// Shared work units, used synchronously by Web and frame-by-frame by native.
// Yields precede real work; there is no fabricated progress or minimum delay.
export function* buildWalkSteps<T extends TourBuilderPlace>(
  places: readonly T[],
  settings: WalkSettings,
  now = Date.now(),
): Generator<WalkBuildStage, WalkRoute<T>, void> {
  yield "matching";
  const budget = settings.deadline
    ? Math.floor((settings.deadline - now) / 60000)
    : settings.minutes;
  if (budget === 0 && settings.deadline && settings.deadline > now)
    return measureWalk([], settings.start, settings.finish);
  if (!Number.isFinite(budget) || budget <= 0 || budget > 1440)
    throw new Error("Invalid time budget");
  const selectedSlugs = settings.selectedPlaceSlugs;
  if (selectedSlugs && (
    selectedSlugs.length === 0 ||
    new Set(selectedSlugs).size !== selectedSlugs.length ||
    selectedSlugs.some(slug => typeof slug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) ||
    selectedSlugs.some(slug => !places.some(place => place.slug === slug))
  )) throw new Error("Invalid selected places");
  const constrainedPlaces = selectedSlugs
    ? places.filter(place => selectedSlugs.includes(place.slug))
    : places;
  const legacyInterests = settings.interests.filter(
    (key): key is TourPreferences["interests"][number] =>
      ["history", "architecture", "hidden-gems", "family"].includes(key),
  );
  // Reuse the canonical eligibility and ranking algorithm; allow an exact budget
  // and reserve the finish leg before accepting each candidate.
  const ordered = [...constrainedPlaces].sort(
    (a, b) =>
      interestScore(b, settings.interests) -
      interestScore(a, settings.interests),
  );
  yield "checking";
  if (selectedSlugs) {
    // The traveler fixed the set; only the order is ours. Search for the
    // shortest order instead of rejecting a set that fits in another order.
    if (!constrainedPlaces.every(isEligibleTourPlace))
      throw new Error("Selected places do not fit the available walking time or eligibility");
    yield "fitting";
    const route = measureWalk(
      orderSelectedPlaces(constrainedPlaces, settings.start, settings.finish),
      settings.start,
      settings.finish,
    );
    if (route.minutes > budget)
      throw new Error("Selected places do not fit the available walking time or eligibility");
    const walkingCap = settings.walking === "easy"
      ? Math.min(35, budget / 3)
      : settings.walking === "balanced" ? budget / 2 : Infinity;
    if (route.walkingMinutes > walkingCap)
      throw new Error("Selected places exceed walking preference limits");
    yield "choosing";
    return route;
  }
  // Plan with walk-stop time; return the traveler's original place objects.
  const originals = new Map<TourBuilderPlace, T>();
  const walkStops = ordered.map(place => {
    const stop = { ...place, durationMinutes: walkStopMinutes(place) };
    originals.set(stop, place);
    return stop;
  });
  const result = buildPersonalizedTour({
    places: walkStops,
    distanceFactor: WALK_DETOUR_FACTOR,
    preferences: {
      interests: legacyInterests,
      walkingPreference:
        settings.walking === "easy" ? "less-walking" : "standard",
    },
    timeBudgetMinutes: 180,
    planningBudgetMinutes: budget,
    origin: settings.start,
    finish: settings.finish,
    additionalInterestTags: [
      ...(settings.categories ?? []),
      ...settings.interests
        .filter((key) => !legacyInterests.some((interest) => interest === key))
        .flatMap((key) => [...interestTags[key]]),
    ],
  });
  yield "fitting";
  let selected = result.stops.map((stop) => originals.get(stop.place) as T);
  if (settings.walking === "easy") {
    // A shorter walking cap is a real preference, not just a visual toggle.
    while (
      selected.length &&
      measureWalk(selected, settings.start, settings.finish).walkingMinutes >
        Math.min(35, budget / 3)
    )
      selected = selected.slice(0, -1);
  } else if (settings.walking === "balanced") {
    while (
      selected.length &&
      measureWalk(selected, settings.start, settings.finish).walkingMinutes >
        budget / 2
    )
      selected = selected.slice(0, -1);
  }
  yield "choosing";
  return measureWalk(selected, settings.start, settings.finish);
}
export function deadlineForToday(
  value: string,
  now = new Date(),
): number | undefined {
  // Native Arabic keyboards may enter Arabic-Indic digits; browser time inputs
  // already normalize them. Accept the same clock value on every platform.
  value = value.replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) - (digit >= "۰" ? 0x06f0 : 0x0660)));
  if (!/^\d{2}:\d{2}$/.test(value)) return undefined;
  const [hours, minutes] = value.split(":").map(Number);
  if (hours > 23 || minutes > 59) return undefined;
  const target = new Date(now);
  // A spring-forward gap must not move the selected return time forward.
  // For a repeated fall-back time, Date chooses the earlier occurrence.
  target.setHours(hours, minutes, 0, 0);
  if (target.getHours() !== hours || target.getMinutes() !== minutes) return undefined;
  return target.getTime() > now.getTime() ? target.getTime() : undefined;
}
