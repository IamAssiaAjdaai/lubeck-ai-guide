import type { CuratedProgress } from "@citywalk/traveler-core";
import { walkStopMinutes } from "@citywalk/traveler-core/walkPlanner";

import type { PublicPlaceCard } from "./api/contracts";
import type { LiveWalkSession } from "./liveWalkStorage";

export type CuratedLiveInput = Parameters<
  typeof import("./liveWalkStorage").syncLiveWalkSession
>[0];

/** Walk-between-stops allowance so the Live Activity's time left is not too tight. */
const WALK_MINUTES_BETWEEN_STOPS = 6;

export function curatedLiveJourneyId(tourSlug: string) {
  return `published-${tourSlug}`;
}

/**
 * Maps a running curated walk onto the Live Walk session the lock screen and
 * Dynamic Island already render. Returns undefined when nothing is left to walk.
 */
export function buildCuratedLiveInput(input: Readonly<{
  progress: CuratedProgress;
  places: readonly PublicPlaceCard[];
  cityName: string;
  locale: string;
  nameFor: (place: PublicPlaceCard) => string;
}>): CuratedLiveInput | undefined {
  const { progress, places, cityName, locale, nameFor } = input;
  const stops = progress.stopSlugs.flatMap((slug, index) => {
    if (progress.statuses[index] !== "pending") return [];
    const place = places.find((candidate) => candidate.slug === slug);
    if (!place) return [];
    return [{
      slug,
      name: nameFor(place),
      point: place.coordinates,
      durationMinutes: walkStopMinutes(place),
      storyReady: place.media.some(
        (media) =>
          media.kind === "audio" &&
          media.purpose === "audio" &&
          media.locale === locale,
      ),
    }];
  });
  if (!stops.length) return undefined;
  const total = progress.stopSlugs.length;
  const plannedMinutes = Math.max(
    10,
    Math.round(
      stops.reduce((sum, stop) => sum + stop.durationMinutes, 0) +
        stops.length * WALK_MINUTES_BETWEEN_STOPS,
    ),
  );
  return {
    journeyId: curatedLiveJourneyId(progress.tourSlug),
    citySlug: progress.citySlug,
    cityName,
    locale,
    plannedMinutes,
    startedAt: progress.startedAt,
    visitedCount: total - stops.length,
    totalStops: total,
    stops,
    takeBack: false,
    curatedWalk: true,
  };
}

export function ownsLiveSession(
  session: LiveWalkSession | undefined,
  tourSlug: string,
) {
  return session?.journeyId === curatedLiveJourneyId(tourSlug);
}
