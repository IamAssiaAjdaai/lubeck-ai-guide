/**
 * Dashboard overview derived only from records already filtered to the
 * signed-in staff member's city scope. Pure: no I/O, no staff metadata.
 */
type Status = string;
type Localized = Readonly<{ locale: string; name?: string | null; title?: string | null }>;

export type OverviewCity = Readonly<{ id: number; name: string; publicationStatus: Status; localizations: readonly Localized[] }>;
export type OverviewPlace = Readonly<{ id: number; cityId: number; slug: string; publicationStatus: Status; localizations: readonly Localized[] }>;
export type OverviewTour = Readonly<{ id: number; cityId: number; slug: string; publicationStatus: Status; localizations: readonly Localized[] }>;

export type AttentionKind = "in_review" | "missing_image" | "missing_translation";
export type AttentionItem = Readonly<{
  kind: AttentionKind;
  entity: "place" | "tour";
  id: number;
  cityId: number;
  cityName: string;
  title: string;
  detail: string;
  href: string;
}>;

export type CityOverview = Readonly<{
  id: number;
  name: string;
  publicationStatus: Status;
  placeCount: number;
  publishedPlaceCount: number;
  tourCount: number;
  languageCount: number;
  /** Share of places already published, 0–100; null when the city has no places. */
  publishedShare: number | null;
  /** Short-lived Admin preview URL of the city's cover image, when one qualifies. */
  coverUrl?: string | null;
}>;

export type DashboardOverview = Readonly<{
  totals: Readonly<{ places: number; publishedPlaces: number; tours: number; draftTours: number; languages: number; inReview: number }>;
  cities: readonly CityOverview[];
  attention: readonly AttentionItem[];
  attentionTotal: number;
}>;

export const ATTENTION_LIMIT = 6;

export function displayName(localizations: readonly Localized[], fallback: string): string {
  const pick = localizations.find(({ locale }) => locale === "en") ?? localizations[0];
  return pick?.name ?? pick?.title ?? fallback;
}

export function buildDashboardOverview(input: Readonly<{
  cities: readonly OverviewCity[];
  places: readonly OverviewPlace[];
  tours: readonly OverviewTour[];
  placeIdsWithImage: ReadonlySet<number>;
}>): DashboardOverview {
  const cityById = new Map(input.cities.map((city) => [city.id, city]));
  const places = input.places.filter(({ cityId }) => cityById.has(cityId));
  const tours = input.tours.filter(({ cityId }) => cityById.has(cityId));
  const cityName = (id: number) => {
    const city = cityById.get(id)!;
    return displayName(city.localizations, city.name);
  };

  const attention: AttentionItem[] = [];
  for (const tour of tours) {
    if (tour.publicationStatus !== "in_review") continue;
    attention.push({ kind: "in_review", entity: "tour", id: tour.id, cityId: tour.cityId, cityName: cityName(tour.cityId),
      title: displayName(tour.localizations, tour.slug), detail: "Walk waiting for review", href: `/admin/tours/${tour.id}` });
  }
  for (const place of places) {
    const base = { entity: "place" as const, id: place.id, cityId: place.cityId, cityName: cityName(place.cityId),
      title: displayName(place.localizations, place.slug), href: `/admin/places/${place.id}` };
    if (place.publicationStatus === "in_review") {
      attention.push({ ...base, kind: "in_review", detail: "Place waiting for review" });
    }
    if (place.publicationStatus === "archived") continue;
    if (!input.placeIdsWithImage.has(place.id)) {
      attention.push({ ...base, kind: "missing_image", detail: "No image attached yet" });
    }
    const cityLocales = cityById.get(place.cityId)!.localizations.map(({ locale }) => locale);
    const placeLocales = new Set(place.localizations.map(({ locale }) => locale));
    const missing = cityLocales.filter((locale) => !placeLocales.has(locale));
    if (missing.length > 0) {
      attention.push({ ...base, kind: "missing_translation", detail: `Text missing in ${missing.map((l) => l.toUpperCase()).join(", ")}` });
    }
  }
  const order: Record<AttentionKind, number> = { in_review: 0, missing_image: 1, missing_translation: 2 };
  attention.sort((a, b) => order[a.kind] - order[b.kind] || a.title.localeCompare(b.title));

  const cities = input.cities.map((city): CityOverview => {
    const cityPlaces = places.filter(({ cityId }) => cityId === city.id);
    const published = cityPlaces.filter(({ publicationStatus }) => publicationStatus === "published").length;
    return {
      id: city.id,
      name: displayName(city.localizations, city.name),
      publicationStatus: city.publicationStatus,
      placeCount: cityPlaces.length,
      publishedPlaceCount: published,
      tourCount: tours.filter(({ cityId }) => cityId === city.id).length,
      languageCount: city.localizations.length,
      publishedShare: cityPlaces.length === 0 ? null : Math.round((published / cityPlaces.length) * 100),
    };
  });

  return {
    totals: {
      places: places.length,
      publishedPlaces: places.filter(({ publicationStatus }) => publicationStatus === "published").length,
      tours: tours.length,
      draftTours: tours.filter(({ publicationStatus }) => publicationStatus === "draft").length,
      languages: new Set(input.cities.flatMap(({ localizations }) => localizations.map(({ locale }) => locale))).size,
      inReview: [...places, ...tours].filter(({ publicationStatus }) => publicationStatus === "in_review").length,
    },
    cities,
    attention: attention.slice(0, ATTENTION_LIMIT),
    attentionTotal: attention.length,
  };
}
