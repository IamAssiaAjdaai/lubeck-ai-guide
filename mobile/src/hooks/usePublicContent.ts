import { isActiveSeason, localSeasonDate } from "../../../packages/traveler-core/src/seasonalWindow";
import { useCallback, useEffect, useState } from "react";

import { citywalkApi } from "../lib/api/instance";
import {
  parseCityIndexResponse,
  parseCitySummaryResponse,
  parsePlaceResponse,
  type GuideEligibilityResponse,
  type NativeLocale,
  type PublicCityIndexResponse,
  type PublicCitySummaryResponse,
  type PublicPlaceResponse,
} from "../lib/api/contracts";
import {
  PublicContentRemovedError,
  publicContentCache,
  publicContentCacheKey,
  type PublicContentFetch,
} from "../lib/publicContentCache";

type ContentState<T> =
  | Readonly<{ status: "loading" }>
  | Readonly<{ status: "available"; data: T }>
  | Readonly<{ status: "error"; removed?: true }>;

type RemoteState<T> = ContentState<T> & { retry: () => void };

export function usePublicCities(locale: NativeLocale): RemoteState<PublicCityIndexResponse> {
  const fetcher = useCallback(
    (etag: string | undefined, signal: AbortSignal) => citywalkApi.loadCities(locale, etag, signal),
    [locale],
  );
  return useCachedPublicContent(
    publicContentCacheKey("cities", locale),
    parseCityIndexResponse,
    fetcher,
  );
}

export function usePublicCity(
  citySlug: string,
  locale: NativeLocale,
): RemoteState<PublicCitySummaryResponse> {
  const fetcher = useCallback(
    (etag: string | undefined, signal: AbortSignal) =>
      citywalkApi.loadCitySummary(citySlug, locale, etag, signal),
    [citySlug, locale],
  );
  const result = useCachedPublicContent(
    publicContentCacheKey("city", locale, citySlug),
    parseCitySummaryResponse,
    fetcher,
  );
  const hasSeasonal = result.status === "available" && result.data.places.some(({ status }) => status === "seasonal");
  const now = useSeasonClock(hasSeasonal);
  if (!hasSeasonal || result.status !== "available") return result;
  const today = localSeasonDate(result.data.city.timezone, now);
  const places = result.data.places.filter(place => place.status !== "seasonal" || isActiveSeason(place.season, today));
  if (places.length === result.data.places.length) return result;
  const visible = new Set(places.map(place => place.slug));
  const tours = result.data.tours.filter(tour => tour.stops.every(stop => visible.has(stop.placeSlug)));
  return { ...result, data: { ...result.data, places, tours } };
}

export function usePublicPlace(
  citySlug: string,
  placeSlug: string,
  locale: NativeLocale,
): RemoteState<PublicPlaceResponse> {
  const fetcher = useCallback(
    (etag: string | undefined, signal: AbortSignal) =>
      citywalkApi.loadPlace(citySlug, placeSlug, locale, etag, signal),
    [citySlug, locale, placeSlug],
  );
  const result = useCachedPublicContent(
    publicContentCacheKey("place", locale, citySlug, placeSlug),
    parsePlaceResponse,
    fetcher,
  );
  const seasonal = result.status === "available" && result.data.place.status === "seasonal";
  const now = useSeasonClock(seasonal);
  if (seasonal && result.status === "available" &&
      !isActiveSeason(result.data.place.season, localSeasonDate(result.data.city.timezone, now))) {
    return { status: "error", removed: true, retry: result.retry };
  }
  return result;
}

export function prefetchPublicCity(citySlug: string, locale: NativeLocale): Promise<void> {
  return publicContentCache.prefetch(
    publicContentCacheKey("city", locale, citySlug),
    parseCitySummaryResponse,
    (etag, signal) => citywalkApi.loadCitySummary(citySlug, locale, etag, signal),
  );
}

export function prefetchPublicPlace(
  citySlug: string,
  placeSlug: string,
  locale: NativeLocale,
): Promise<void> {
  return publicContentCache.prefetch(
    publicContentCacheKey("place", locale, citySlug, placeSlug),
    parsePlaceResponse,
    (etag, signal) => citywalkApi.loadPlace(citySlug, placeSlug, locale, etag, signal),
  );
}

export function useGuideEligibility(
  citySlug: string,
  placeSlug: string,
): RemoteState<GuideEligibilityResponse> {
  return useRemoteContent(
    () => citywalkApi.getGuideEligibility(citySlug, placeSlug),
    [citySlug, placeSlug],
  );
}

function useCachedPublicContent<T>(
  key: string,
  parse: (value: unknown) => T,
  fetcher: (etag: string | undefined, signal: AbortSignal) => Promise<PublicContentFetch<T>>,
): RemoteState<T> {
  const [attempt, setAttempt] = useState(0);
  const cached = publicContentCache.peek<T>(key);
  const [state, setState] = useState<Readonly<{
    requestKey: string;
    result: ContentState<T>;
  }>>({
    requestKey: key,
    result: cached ? { status: "available", data: cached } : { status: "loading" },
  });

  useEffect(() => {
    let active = true;
    const updateFromCache = (removal?: PublicContentRemovedError) => {
      if (!active) return;
      const data = publicContentCache.peek<T>(key);
      setState({
        requestKey: key,
        result: data ? { status: "available", data } : contentError(removal),
      });
    };
    const unsubscribe = publicContentCache.subscribe(key, updateFromCache);
    void publicContentCache.load(key, parse, fetcher)
      .then((data) => {
        if (active) setState({ requestKey: key, result: { status: "available", data } });
      })
      .catch((error: unknown) => {
        if (active && !publicContentCache.peek<T>(key)) {
          setState({ requestKey: key, result: contentError(error) });
        }
      });
    return () => {
      active = false;
      unsubscribe();
      publicContentCache.cancelIfUnused(key);
    };
  }, [fetcher, key, parse, attempt]);

  const retry = () => {
    setState({ requestKey: key, result: cached ? { status: "available", data: cached } : { status: "loading" } });
    setAttempt(value => value + 1);
  };
  const result = state.requestKey !== key
    ? cached ? { status: "available" as const, data: cached } : { status: "loading" as const }
    : state.result;
  return { ...result, retry };
}

function useSeasonClock(enabled: boolean): Date {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    const timer = setInterval(() => tick(value => value + 1), 30_000);
    return () => clearInterval(timer);
  }, [enabled]);
  return new Date();
}

function contentError(error: unknown): { status: "error"; removed?: true } {
  return error instanceof PublicContentRemovedError
    ? { status: "error", removed: true }
    : { status: "error" };
}

function useRemoteContent<T>(load: () => Promise<T>, dependencies: readonly unknown[]): RemoteState<T> {
  const [attempt, setAttempt] = useState(0);
  const requestKey = JSON.stringify(dependencies);
  const [state, setState] = useState<Readonly<{
    requestKey: string;
    result: ContentState<T>;
  }>>({ requestKey, result: { status: "loading" } });

  useEffect(() => {
    let active = true;
    void load()
      .then((data) => {
        if (active) setState({ requestKey, result: { status: "available", data } });
      })
      .catch(() => {
        if (active) setState({ requestKey, result: { status: "error" } });
      });
    return () => {
      active = false;
    };
    // The caller supplies stable scalar dependencies for its loader.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...dependencies, attempt]);

  return { ...(state.requestKey === requestKey ? state.result : { status: "loading" as const }), retry: () => {
    setState({ requestKey, result: { status: "loading" } });
    setAttempt(value => value + 1);
  } };
}
