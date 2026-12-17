import { resolvePlaceOpening, seasonalStatus } from "../../../packages/traveler-core/src/seasonalWindow";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";

import { citywalkApi } from "../lib/api/instance";
import { localEditorialPreview } from "../lib/api/editorialPreview";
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
  const published = useCachedPublicContent(
    publicContentCacheKey("cities", locale),
    parseCityIndexResponse,
    fetcher,
  );
  const preview = localEditorialPreview(citywalkApi.origin, "lubeck");
  const working = useEditorialPreview("cities", locale, parseCityIndexResponse, preview);
  return preview ? working : published;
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
  const published = useCachedPublicContent(
    publicContentCacheKey("city", locale, citySlug),
    parseCitySummaryResponse,
    fetcher,
  );
  const preview = localEditorialPreview(citywalkApi.origin, citySlug);
  const drafts = useEditorialPreview("city", locale, parseCitySummaryResponse, preview);
  const selected = preview ? drafts : published;
  const now = useSeasonClock(selected.status === "available" &&
    Boolean(selected.data.seasonalExperiences?.length || selected.data.places.some(place => place.status === "seasonal" || Boolean(place.season))));
  if (selected.status !== "available") return selected;
  const data = selected.data;
  const experiences = new Map([...data.places.filter(place => place.status === "seasonal"),
    ...data.seasonalExperiences ?? []].map(place => [place.slug, place]));
  const permanent = data.places.filter(place => place.status !== "seasonal")
    .map(place => resolvePlaceOpening(place, data.city.timezone, now));
  if (!experiences.size) return { ...selected, data: { ...data, places: permanent } };
  const status = (place: typeof data.places[number]) => seasonalStatus(place.season, data.city.timezone, now);
  const seasonalExperiences = [...experiences.values()].filter(place => {
    const state = status(place);
    return state !== "expired" && state !== "unavailable";
  });
  const places = [...permanent,
    ...seasonalExperiences.filter(place => status(place) === "open").map(place => ({ ...place, status: "open" as const }))];
  const walkable = new Set(places.map(place => place.slug));
  return {
    ...selected,
    data: { ...data, seasonalExperiences, places, tours: data.tours.filter(tour =>
      tour.stops.every(stop => walkable.has(stop.placeSlug))) },
  };
}

function useEditorialPreview<T>(
  resource: "city" | "cities",
  locale: NativeLocale,
  parse: (value: unknown) => T,
  preview: ReturnType<typeof localEditorialPreview>,
) {
  const enabled = Boolean(preview);
  const [focus, setFocus] = useState(0);
  useFocusEffect(useCallback(() => {
    if (enabled) setFocus(value => value + 1);
  }, [enabled]));
  return useRemoteContent(async () => {
    if (!preview) throw new Error("Editorial preview is disabled.");
    const response = await fetch(citywalkApi.resolveUrl(preview.path + resource + "?locale=" + encodeURIComponent(locale)), {
      headers: preview.headers,
    });
    if (!response.ok) throw new Error("Editorial preview unavailable.");
    return parse(await response.json());
  }, [resource, locale, focus], enabled);
}

export function useSeasonClock(enabled: boolean) {
  const [, tick] = useState(0);
  useFocusEffect(useCallback(() => {
    if (!enabled) return;
    tick(value => value + 1);
    const timer = setInterval(() => tick(value => value + 1), 15_000);
    return () => clearInterval(timer);
  }, [enabled]));
  return new Date();
}

export function usePublicPlace(
  citySlug: string,
  placeSlug: string,
  locale: NativeLocale,
): RemoteState<PublicPlaceResponse> {
  const preview = localEditorialPreview(citywalkApi.origin, citySlug);
  const placePath = preview ? preview.path + encodeURIComponent(placeSlug) + "?locale=" + encodeURIComponent(locale) : undefined;
  const [focusRevision, setFocusRevision] = useState(0);
  useFocusEffect(useCallback(() => {
    if (placePath) setFocusRevision(value => value + 1);
  }, [placePath]));
  const working = useRemoteContent(async () => {
    if (!placePath || !preview) throw new Error("Editorial preview is disabled.");
    const response = await fetch(citywalkApi.resolveUrl(placePath), { headers: preview.headers });
    if (!response.ok) throw new Error("Editorial preview unavailable.");
    return parsePlaceResponse(await response.json());
  }, [placePath, focusRevision], Boolean(placePath));
  const fetcher = useCallback(
    (etag: string | undefined, signal: AbortSignal) =>
      citywalkApi.loadPlace(citySlug, placeSlug, locale, etag, signal),
    [citySlug, locale, placeSlug],
  );
  const published = useCachedPublicContent(
    publicContentCacheKey("place", locale, citySlug, placeSlug),
    parsePlaceResponse,
    fetcher,
  );
  return preview ? working : published;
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
  placeSlug?: string,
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

function contentError(error: unknown): { status: "error"; removed?: true } {
  return error instanceof PublicContentRemovedError
    ? { status: "error", removed: true }
    : { status: "error" };
}

function useRemoteContent<T>(load: () => Promise<T>, dependencies: readonly unknown[], enabled = true): RemoteState<T> {
  const [attempt, setAttempt] = useState(0);
  const requestKey = JSON.stringify(dependencies);
  const [state, setState] = useState<Readonly<{
    requestKey: string;
    result: ContentState<T>;
  }>>({ requestKey, result: { status: "loading" } });

  useEffect(() => {
    if (!enabled) return;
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
  }, [...dependencies, attempt, enabled]);

  return { ...(state.requestKey === requestKey ? state.result : { status: "loading" as const }), retry: () => {
    setState({ requestKey, result: { status: "loading" } });
    setAttempt(value => value + 1);
  } };
}
