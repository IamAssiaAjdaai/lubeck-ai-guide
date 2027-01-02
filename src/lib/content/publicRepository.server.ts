import { resolveLocalizedContent } from "@citywalk/i18n/content";
import { publishedRouteTiming } from "@citywalk/traveler-core";
import { getLubeckEditorial, lubeckEditorialLocales } from "@/data/lubeckEditorial";
import "server-only";
import { seasonalStatus } from "../../../packages/traveler-core/src/seasonalWindow";
import { isCityLaunched } from "@/data/cityAvailability";
import { PublicContentNotFoundError } from "./errors";
import { assertPublishedTourGraph } from "./tourIntegrity";
import type { PlacePracticalInfo, PracticalKind } from "@/lib/content/practicalInfo";

import { and, asc, eq, inArray } from "drizzle-orm";

import { cities } from "@/data/cities";
import {
  getPlace,
  lubeckLandmarks,
  lubeckPlaces,
  type Place,
  type PlaceContent,
} from "@/data/places";
import { getDb } from "@/db/client";
import {
  citiesTable,
  cityLocalizationsTable,
  contentTagsTable,
  placeContentTagsTable,
  placeLocalizationsTable,
  placeRevisionsTable,
  placesTable,
  tourLocalizationsTable,
  toursTable,
  tourStopsTable,
} from "@/db/schema";
import { assertContentSourceAllowed, getContentSource, type ContentSource } from "@/lib/content/source";
import { isLocale, locales, type Locale } from "@/lib/i18n";
import { getPublicMediaSnapshot } from "@/lib/media/publicMedia.server";
import {
  publicLegacyImageVariants,
  publicMediaImageVariants,
} from "@/lib/media/imageVariants";
import type { PublicMedia } from "@/lib/media/types";
import { loadPublicPartners } from "@/lib/partners/public.server";
import type { PublicPartner } from "@/lib/partners/types";

export type PublicCityLocalization = Readonly<{
  name: string;
  shortDescription?: string;
  description?: string;
}>;

export type PublicTourLocalization = Readonly<{
  title: string;
  shortDescription?: string;
  description?: string;
}>;

export type PublicTour = Readonly<{
  slug: string;
  estimatedDurationMinutes?: number;
  content: Readonly<Partial<Record<Locale, PublicTourLocalization>>>;
  stops: readonly Readonly<{
    placeSlug: string;
    position: number;
    visitDurationMinutes?: number;
  }>[];
  /** Part of the City Pass. Its stops must never reach a public response. */
  requiresCityPass?: true;
}>;

export type PublicCitySnapshot = Readonly<{
  city: Readonly<{
    slug: string;
    countryCode?: string;
    timezone?: string;
    content: Readonly<Partial<Record<Locale, PublicCityLocalization>>>;
  }>;
  places: readonly Place[];
  seasonalExperiences?: readonly Place[];
  tours: readonly PublicTour[];
  media?: Readonly<{
    city: readonly PublicMedia[];
    places: Readonly<Record<string, readonly PublicMedia[]>>;
    tours: Readonly<Record<string, readonly PublicMedia[]>>;
  }>;
  /** #487: branding of active, approved partners by place and tour slug. */
  partners?: Readonly<{
    places: Readonly<Record<string, PublicPartner>>;
    tours: Readonly<Record<string, PublicPartner>>;
    /** #499: places free for travelers: partner places and stops of partner walks. */
    freePlaces: readonly string[];
  }>;
}>;

export type PublicCitySummary = Readonly<{
  city: Readonly<{
    slug: string;
    countryCode?: string;
    timezone?: string;
    content: Readonly<Partial<Record<Locale, PublicCityLocalization>>>;
  }>;
  media?: readonly PublicMedia[];
}>;

export type PublicPlaceCard = Readonly<{
  slug: string;
  category: Place["category"];
  coordinates: Place["coordinates"];
  durationMinutes: number;
  environment: Place["environment"];
  pricing: Place["pricing"];
  status?: Place["status"];
  season?: Place["season"];
  mustSee?: true;
  practicalKind?: PracticalKind;
  partner?: PublicPartner;
  freeAccess?: true;
  tags: readonly string[];
  image?: string;
  imageVariants?: ReturnType<typeof publicLegacyImageVariants>;
  media: readonly PublicMedia[];
  requestedLocale: Locale;
  resolvedLocale: Locale;
  didFallback: boolean;
  content: Readonly<{
    name: string;
    shortDescription: string;
  }>;
}>;

export type ResolvedPublicContent<TContent> = Readonly<{
  requestedLocale: Locale;
  resolvedLocale: Locale;
  didFallback: boolean;
  content: TContent;
}>;

export type TravelerDiscoverabilityInput = Readonly<{
  publicationStatus: string;
  authoredLocalizationCount: number;
  publishedTravelerVisiblePlaceCount: number;
}>;

export function isTravelerDiscoverableCity({
  publicationStatus,
  authoredLocalizationCount,
  publishedTravelerVisiblePlaceCount,
}: TravelerDiscoverabilityInput): boolean {
  return (
    publicationStatus === "published" &&
    authoredLocalizationCount > 0 &&
    publishedTravelerVisiblePlaceCount > 0
  );
}

export async function getPublicCitySnapshot(
  citySlug: string,
  source: ContentSource = getContentSource(),
  asOf = new Date(),
): Promise<PublicCitySnapshot> {
  assertContentSourceAllowed(source);
  if (!isCityLaunched(citySlug)) throw new PublicContentNotFoundError();
  if (source === "code") {
    const snapshot = getCodeSnapshot(citySlug);
    assertCompleteSnapshot(snapshot);
    return filterSeasonalSnapshot(snapshot, asOf);
  }
  if (source === "database") {
    const snapshot = await loadPublishedDatabaseSnapshot(citySlug);
    assertCompleteSnapshot(snapshot);
    return filterSeasonalSnapshot(snapshot, asOf);
  }
  try {
    const snapshot = await loadPublishedDatabaseSnapshot(citySlug);
    assertCompleteSnapshot(snapshot);
    return filterSeasonalSnapshot(snapshot, asOf);
  } catch {
    console.warn("CITYWALK development auto source: using curated code because the database snapshot is unavailable.");
    return filterSeasonalSnapshot(getCodeSnapshot(citySlug), asOf);
  }
}

export function filterSeasonalSnapshot(snapshot: PublicCitySnapshot, now = new Date()): PublicCitySnapshot {
  if (!snapshot.places.some(({ status }) => status === "seasonal")) return snapshot;
  const state = (place: Place) => seasonalStatus(place.season, snapshot.city.timezone, now);
  const places = snapshot.places.filter(place => place.status !== "seasonal" || state(place) === "open");
  const seasonalExperiences = snapshot.places.filter(place => {
    if (place.status !== "seasonal") return false;
    const status = state(place);
    return status !== "expired" && status !== "unavailable";
  });
  const visible = new Set(places.map(({ slug }) => slug));
  const discoverable = new Set([...visible, ...seasonalExperiences.map(({ slug }) => slug)]);
  return {
    ...snapshot,
    places,
    seasonalExperiences,
    tours: snapshot.tours.filter(tour => tour.stops.every(stop => visible.has(stop.placeSlug))),
    ...(snapshot.media ? {
      media: {
        ...snapshot.media,
        places: Object.fromEntries(Object.entries(snapshot.media.places).filter(([slug]) => discoverable.has(slug))),
      },
    } : {}),
  };
}

export async function getPublicCitySummaries(
  source: ContentSource = getContentSource(),
): Promise<readonly PublicCitySummary[]> {
  assertContentSourceAllowed(source);
  if (source === "code") return [getCodeCitySummary()];
  if (source === "database") return loadPublishedDatabaseCitySummaries();
  try {
    const summaries = await loadPublishedDatabaseCitySummaries();
    if (summaries.length > 0) return summaries;
    console.warn("CITYWALK development auto source: using curated code because no cities are published.");
    return [getCodeCitySummary()];
  } catch {
    console.warn("CITYWALK development auto source: using curated code because city discovery is unavailable.");
    return [getCodeCitySummary()];
  }
}

export function resolvePublicLocalization<TContent>(
  content: Readonly<Partial<Record<Locale, TContent>>>,
  requestedLocale: Locale,
  identity?: string,
): ResolvedPublicContent<TContent> | undefined {
  // Preserve the existing canonical fallback order when English is absent.
  const canonicalLocale = (["de", ...locales] as const).find(locale => content[locale] != null);
  return resolveLocalizedContent({
    translations: content,
    identity,
    canonical: canonicalLocale ? { locale: canonicalLocale, content: content[canonicalLocale]! } : undefined,
  }, requestedLocale);
}

export function toLocalizedPublicCityResponse(
  snapshot: PublicCitySnapshot,
  requestedLocale: Locale,
) {
  const city = resolvePublicLocalization(snapshot.city.content, requestedLocale, `city:${snapshot.city.slug}`);
  if (!city) throw new Error("Published city has no authored localization.");
  return {
    city: {
      slug: snapshot.city.slug,
      ...(snapshot.city.countryCode ? { countryCode: snapshot.city.countryCode } : {}),
      ...(snapshot.city.timezone ? { timezone: snapshot.city.timezone } : {}),
      ...city,
      media: publicMediaForLocale(snapshot.media?.city ?? [], requestedLocale),
    },
    places: snapshot.places.flatMap((place) => {
      const resolved = resolvePublicLocalization(place.content, requestedLocale, `place:${place.slug}`);
      if (!resolved) return [];
      return [{
        slug: place.slug,
        category: place.category,
        coordinates: place.coordinates,
        durationMinutes: place.durationMinutes,
        environment: place.environment,
        pricing: place.pricing,
        status: place.status,
        ...(place.season ? { season: place.season } : {}),
        statusVerifiedAt: place.statusVerifiedAt,
        visitNoteVerifiedAt: place.visitNoteVerifiedAt,
        visitNoteValidUntil: place.visitNoteValidUntil,
        ...publishedPractical(place),
        ...partnerBranding(snapshot.partners?.places, place.slug),
        ...(isFreePlace(snapshot, place.slug) ? { freeAccess: true as const } : {}),
        image: place.image,
        ...(place.image ? { imageVariants: publicLegacyImageVariants(place.image) } : {}),
        tags: place.tags,
        media: publicMediaForLocale(
          snapshot.media?.places[place.slug] ?? [],
          requestedLocale,
        ),
        ...resolved,
      }];
    }),
    tours: snapshot.tours.flatMap((tour) => {
      const resolved = resolvePublicLocalization(tour.content, requestedLocale, `tour:${tour.slug}`);
      if (!resolved) return [];
      return [{
        slug: tour.slug,
        estimatedDurationMinutes: tour.estimatedDurationMinutes,
        ...publicStops(tour),
        ...partnerBranding(snapshot.partners?.tours, tour.slug),
        media: publicMediaForLocale(
          snapshot.media?.tours[tour.slug] ?? [],
          requestedLocale,
        ),
        ...resolved,
      }];
    }),
  };
}

export function toLocalizedPublicCitySummaryResponse(
  snapshot: PublicCitySnapshot,
  requestedLocale: Locale,
) {
  const full = toLocalizedPublicCityResponse(snapshot, requestedLocale);
  const seasonal = snapshot.seasonalExperiences?.length
    ? toLocalizedPublicCityResponse({ ...snapshot, places: snapshot.seasonalExperiences, tours: [] }, requestedLocale).places
    : [];
  const card = (place: typeof full.places[number]): PublicPlaceCard => ({
      slug: place.slug,
      category: place.category,
      coordinates: place.coordinates,
      durationMinutes: place.durationMinutes,
      environment: place.environment,
      pricing: place.pricing,
      ...(place.status ? { status: place.status } : {}),
      ...(place.season ? { season: place.season } : {}),
      ...(place.mustSee ? { mustSee: true as const } : {}),
      ...(place.practicalKind ? { practicalKind: place.practicalKind } : {}),
      ...(place.partner ? { partner: place.partner } : {}),
      ...(place.freeAccess ? { freeAccess: true as const } : {}),
      tags: place.tags,
      ...(place.image ? { image: place.image } : {}),
      ...(place.imageVariants ? { imageVariants: place.imageVariants } : {}),
      // The apps' walk player reads audio from this list; only the exact locale is sent.
      media: place.media.filter(
        ({ kind, purpose, locale }) =>
          (kind === "image" && ["card", "hero", "thumbnail"].includes(purpose)) ||
          (kind === "audio" && purpose === "audio" && locale === requestedLocale),
      ),
      requestedLocale: place.requestedLocale,
      resolvedLocale: place.resolvedLocale,
      didFallback: place.didFallback,
      content: {
        name: place.content.name,
        shortDescription: place.content.shortDescription,
      },
    });
  return {
    city: full.city,
    places: full.places.map(card),
    ...(seasonal.length ? { seasonalExperiences: seasonal.map(card) } : {}),
    tours: full.tours.map((tour) => ({
      ...tour,
      content: {
        title: tour.content.title,
        ...(tour.content.shortDescription
          ? { shortDescription: tour.content.shortDescription }
          : {}),
      },
      media: tour.media.filter(
        ({ kind, purpose }) =>
          kind === "image" && ["card", "hero", "thumbnail"].includes(purpose),
      ),
    })),
  };
}

export function toLocalizedPublicPlaceResponse(
  snapshot: PublicCitySnapshot,
  placeSlug: string,
  requestedLocale: Locale,
) {
  const seasonal = snapshot.seasonalExperiences?.find(({ slug }) => slug === placeSlug);
  const full = toLocalizedPublicCityResponse(seasonal ? { ...snapshot, places: [seasonal], tours: [] } : snapshot, requestedLocale);
  const place = full.places.find(({ slug }) => slug === placeSlug);
  if (!place) throw new PublicContentNotFoundError("Published place not found.");
  return { city: full.city, place };
}

export function toLocalizedPublicCityIndexResponse(
  summaries: readonly PublicCitySummary[],
  requestedLocale: Locale,
) {
  return {
    cities: summaries.flatMap((summary) => {
      const resolved = resolvePublicLocalization(
        summary.city.content,
        requestedLocale,
        `city:${summary.city.slug}`,
      );
      if (!resolved) return [];
      return [{
        slug: summary.city.slug,
        ...(summary.city.countryCode ? { countryCode: summary.city.countryCode } : {}),
        ...(summary.city.timezone ? { timezone: summary.city.timezone } : {}),
        name: resolved.content.name,
        ...(resolved.content.shortDescription
          ? { shortDescription: resolved.content.shortDescription }
          : {}),
        requestedLocale: resolved.requestedLocale,
        resolvedLocale: resolved.resolvedLocale,
        didFallback: resolved.didFallback,
        media: publicMediaForLocale(summary.media ?? [], requestedLocale),
      }];
    }),
  };
}

async function loadPublishedDatabaseSnapshot(
  citySlug: string,
): Promise<PublicCitySnapshot> {
  const db = getDb();
  const [city] = await db
    .select()
    .from(citiesTable)
    .where(eq(citiesTable.slug, citySlug))
    .limit(1);
  if (!city || city.publicationStatus !== "published") {
    throw new PublicContentNotFoundError("Published city snapshot is unavailable.");
  }
  const [cityLocalizations, placeRows, tourRows] = await Promise.all([
    db
      .select()
      .from(cityLocalizationsTable)
      .where(eq(cityLocalizationsTable.cityId, city.id)),
    db
      .select()
      .from(placesTable)
      .where(eq(placesTable.cityId, city.id))
      .orderBy(asc(placesTable.id)),
    db
      .select()
      .from(toursTable)
      .where(eq(toursTable.cityId, city.id))
      .orderBy(asc(toursTable.id)),
  ]);
  const placeIds = placeRows.map(({ id }) => id);
  const tourIds = tourRows.map(({ id }) => id);
  const [placeRevisions, placeLocalizations, tagRelations, tourLocalizations, stopRows] =
    await Promise.all([
      placeIds.length === 0
        ? Promise.resolve([])
        : db
            .select()
            .from(placeRevisionsTable)
            .where(and(
              eq(placeRevisionsTable.isCurrent, true),
              inArray(placeRevisionsTable.placeId, placeIds),
            )),
      placeIds.length === 0
        ? Promise.resolve([])
        : db
            .select()
            .from(placeLocalizationsTable)
            .where(inArray(placeLocalizationsTable.placeId, placeIds)),
      placeIds.length === 0
        ? Promise.resolve([])
        : db
            .select({
              placeId: placeContentTagsTable.placeId,
              slug: contentTagsTable.slug,
            })
            .from(placeContentTagsTable)
            .innerJoin(
              contentTagsTable,
              eq(placeContentTagsTable.tagId, contentTagsTable.id),
            )
            .where(inArray(placeContentTagsTable.placeId, placeIds)),
      tourIds.length === 0
        ? Promise.resolve([])
        : db
            .select()
            .from(tourLocalizationsTable)
            .where(inArray(tourLocalizationsTable.tourId, tourIds)),
      tourIds.length === 0
        ? Promise.resolve([])
        : db
            .select()
            .from(tourStopsTable)
            .where(inArray(tourStopsTable.tourId, tourIds))
            .orderBy(asc(tourStopsTable.position)),
    ]);
  const currentRevisionByPlaceId = new Map(
    placeRevisions.map((revision) => [revision.placeId, revision] as const),
  );
  const validCityLocalizations = cityLocalizations.filter(
    ({ locale, name }) => isLocale(locale) && name.trim().length > 0,
  );
  const publishedPlaces = placeRows.filter((place) => {
    const revision = currentRevisionByPlaceId.get(place.id);
    const localizationRows = revision
      ? revision.snapshot.localizations
      : placeLocalizations.filter(({ placeId }) => placeId === place.id);
    return (
      place.publicationStatus !== "archived" &&
      (place.publicationStatus === "published" || Boolean(revision)) &&
      localizationRows.some(
        ({ locale, name }) => isLocale(locale) && name.trim().length > 0,
      )
    );
  });
  if (!isTravelerDiscoverableCity({
    publicationStatus: city.publicationStatus,
    authoredLocalizationCount: validCityLocalizations.length,
    publishedTravelerVisiblePlaceCount: publishedPlaces.length,
  })) {
    throw new PublicContentNotFoundError("Published city is not traveler-discoverable.");
  }
  const placeSlugById = new Map(
    publishedPlaces.map(({ id, slug }) => [id, slug] as const),
  );
  const publishedTourRows = tourRows.filter(
    ({ publicationStatus }) => publicationStatus === "published",
  );
  const partners = await loadPublicPartners(
    city.id,
    [...publishedPlaces, ...publishedTourRows].map(({ partnerId }) => partnerId),
  );
  // #499, same rule as freeAccess.server.ts: `partners` holds active partners only.
  const ownedByPartner = ({ partnerId }: Readonly<{ partnerId: number | null }>) =>
    partnerId !== null && partners.has(partnerId);
  const freeTourIds = new Set(publishedTourRows.filter(ownedByPartner).map(({ id }) => id));
  const freePlaceIds = new Set([
    ...publishedPlaces.filter(ownedByPartner).map(({ id }) => id),
    ...stopRows.filter(({ tourId }) => freeTourIds.has(tourId)).map(({ placeId }) => placeId),
  ]);
  // Audio is also free along every walk that is not part of the City Pass.
  const freeAudioTourIds = new Set(publishedTourRows
    .filter(({ id, requiresCityPass }) => !requiresCityPass || freeTourIds.has(id)).map(({ id }) => id));
  const freeAudioPlaceIds = new Set([
    ...freePlaceIds,
    ...stopRows.filter(({ tourId }) => freeAudioTourIds.has(tourId)).map(({ placeId }) => placeId),
  ]);
  const mediaSnapshot = await getPublicMediaSnapshot(
    city.id,
    publishedPlaces.map(({ id }) => id),
    publishedTourRows.map(({ id }) => id),
    { placeIds: freeAudioPlaceIds, tourIds: freeAudioTourIds },
  );
  const partnersBySlug = (rows: readonly Readonly<{ slug: string; partnerId: number | null }>[]) =>
    Object.fromEntries(rows.flatMap(({ slug, partnerId }) => {
      const partner = partnerId === null ? undefined : partners.get(partnerId);
      return partner ? [[slug, partner] as const] : [];
    }));
  if (
    publishedTourRows.some((tour) =>
      stopRows.some(
        (stop) =>
          stop.tourId === tour.id && !placeSlugById.has(stop.placeId),
      ),
    )
  ) {
    throw new Error("Published tour references unpublished content.");
  }
  const places: Place[] = publishedPlaces.map((place) => {
    const revision = currentRevisionByPlaceId.get(place.id);
    const localizationRows = revision
      ? revision.snapshot.localizations
      : placeLocalizations.filter(({ placeId }) => placeId === place.id);
    const content = Object.fromEntries(
      localizationRows
        .filter(
          ({ locale, name }) => isLocale(locale) && name.trim().length > 0,
        )
        .map((localization) => [
          localization.locale,
          {
            name: localization.name,
            shortDescription: localization.shortDescription,
            ...(localization.description
              ? { description: localization.description }
              : {}),
            ...(localization.story ? { story: localization.story } : {}),
            ...(localization.visitNotes
              ? { visitNote: localization.visitNotes }
              : {}),
            ...(localization.facts.length > 0
              ? { facts: localization.facts }
              : {}),
          } satisfies PlaceContent,
        ]),
    ) as Partial<Record<Locale, PlaceContent>>;
    const normalizedTags = revision?.snapshot.tagSlugs ??
      tagRelations
        .filter(({ placeId }) => placeId === place.id)
        .map(({ slug }) => slug);
    const canonical = getPlace(citySlug, place.slug);
    const cmsMedia = mediaSnapshot.places.get(place.id) ?? [];
    const cmsImage = cmsMedia.find(
      ({ kind, purpose }) =>
        kind === "image" && (purpose === "hero" || purpose === "card"),
    );
    const cmsAudio = Object.fromEntries(
      cmsMedia.flatMap((media) =>
        media.kind === "audio" && media.locale
          ? [[media.locale, media.url] as const]
          : [],
      ),
    );
    return {
      slug: place.slug,
      city: citySlug,
      category: revision?.snapshot.category ?? place.category,
      coordinates: {
        lat: revision?.snapshot.latitude ?? place.latitude,
        lng: revision?.snapshot.longitude ?? place.longitude,
      },
      durationMinutes: revision?.snapshot.durationMinutes ?? place.durationMinutes,
      ...((revision ? revision.snapshot.season : place.season)
        ? { season: (revision ? revision.snapshot.season : place.season)! }
        : {}),
      environment: revision?.snapshot.environment ?? place.environment,
      pricing: revision?.snapshot.pricing ?? place.pricing,
      ...((revision ? revision.snapshot.status : place.status)
        ? { status: (revision ? revision.snapshot.status : place.status)! }
        : {}),
      ...((revision?.snapshot.statusVerifiedAt ?? place.statusVerifiedAt)
        ? { statusVerifiedAt: revision?.snapshot.statusVerifiedAt ?? place.statusVerifiedAt! }
        : {}),
      ...((revision?.snapshot.visitNoteVerifiedAt ?? place.visitNoteVerifiedAt)
        ? { visitNoteVerifiedAt: revision?.snapshot.visitNoteVerifiedAt ?? place.visitNoteVerifiedAt! }
        : {}),
      ...((revision?.snapshot.visitNoteValidUntil ?? place.visitNoteValidUntil)
        ? { visitNoteValidUntil: revision?.snapshot.visitNoteValidUntil ?? place.visitNoteValidUntil! }
        : {}),
      ...(cmsImage?.url
        ? { image: cmsImage.url }
        : (revision?.snapshot.image ?? place.image)
          ? { image: revision?.snapshot.image ?? place.image! }
          : {}),
      // #514: once a revision is live, only its published values are public;
      // later unpublished edits on the place row never leak.
      ...publishedPractical(revision ? revision.snapshot : place),
      tags: normalizedTags,
      ...(canonical?.audio || Object.keys(cmsAudio).length > 0
        ? { audio: { ...canonical?.audio, ...cmsAudio } }
        : {}),
      content,
    };
  });
  const tours: PublicTour[] = publishedTourRows
    .map((tour) => ({
      slug: tour.slug,
      ...(tour.estimatedDurationMinutes
        ? { estimatedDurationMinutes: tour.estimatedDurationMinutes }
        : {}),
      ...(tour.requiresCityPass && !freeTourIds.has(tour.id) ? { requiresCityPass: true as const } : {}),
      content: Object.fromEntries(
        tourLocalizations
          .filter(({ tourId, locale }) => tourId === tour.id && isLocale(locale))
          .map((localization) => [localization.locale, {
            title: localization.title,
            ...(localization.shortDescription
              ? { shortDescription: localization.shortDescription }
              : {}),
            ...(localization.description
              ? { description: localization.description }
              : {}),
          }]),
      ),
      stops: stopRows
        .filter(({ tourId }) => tourId === tour.id)
        .flatMap((stop) => {
          const placeSlug = placeSlugById.get(stop.placeId);
          return placeSlug
            ? [{
                placeSlug,
                position: stop.position,
                ...(stop.visitDurationMinutes
                  ? { visitDurationMinutes: stop.visitDurationMinutes }
                  : {}),
              }]
            : [];
        }),
    }));
  return {
    city: {
      slug: city.slug,
      ...(city.countryCode ? { countryCode: city.countryCode } : {}),
      ...(city.timezone ? { timezone: city.timezone } : {}),
      content: Object.fromEntries(
        validCityLocalizations
          .map((localization) => [localization.locale, {
            name: localization.name,
            ...(localization.shortDescription
              ? { shortDescription: localization.shortDescription }
              : {}),
            ...(localization.description
              ? { description: localization.description }
              : {}),
          }]),
      ),
    },
    places,
    tours,
    media: {
      city: mediaSnapshot.city,
      places: Object.fromEntries(
        publishedPlaces.map((place) => [
          place.slug,
          mediaSnapshot.places.get(place.id) ?? [],
        ]),
      ),
      tours: Object.fromEntries(
        publishedTourRows.map((tour) => [
          tour.slug,
          mediaSnapshot.tours.get(tour.id) ?? [],
        ]),
      ),
    },
    ...(partners.size > 0
      ? { partners: {
          places: partnersBySlug(publishedPlaces),
          tours: partnersBySlug(publishedTourRows),
          freePlaces: publishedPlaces.filter(({ id }) => freePlaceIds.has(id)).map(({ slug }) => slug),
        } }
      : {}),
  };
}

async function loadPublishedDatabaseCitySummaries(): Promise<readonly PublicCitySummary[]> {
  const db = getDb();
  const [cityRows, localizations, placeRows, placeRevisions, placeLocalizations] = await Promise.all([
    db
      .select()
      .from(citiesTable)
      .where(eq(citiesTable.publicationStatus, "published"))
      .orderBy(asc(citiesTable.slug)),
    db.select().from(cityLocalizationsTable),
    db.select().from(placesTable),
    db
      .select()
      .from(placeRevisionsTable)
      .where(eq(placeRevisionsTable.isCurrent, true)),
    db.select().from(placeLocalizationsTable),
  ]);
  const currentRevisionByPlaceId = new Map(
    placeRevisions.map((revision) => [revision.placeId, revision] as const),
  );
  const discoverableCities = cityRows.filter((city) =>
    isCityLaunched(city.slug) && isTravelerDiscoverableCity({
      publicationStatus: city.publicationStatus,
      authoredLocalizationCount: localizations.filter(
        ({ cityId, locale, name }) =>
          cityId === city.id && isLocale(locale) && name.trim().length > 0,
      ).length,
      publishedTravelerVisiblePlaceCount: placeRows.filter(
        (place) => {
          if (place.cityId !== city.id || place.publicationStatus === "archived") {
            return false;
          }
          const revision = currentRevisionByPlaceId.get(place.id);
          if (place.publicationStatus !== "published" && !revision) return false;
          const source = revision ? revision.snapshot : place;
          if (source.status === "seasonal" &&
              seasonalStatus(source.season, city.timezone, new Date()) !== "open") return false;
          const localizationRows = revision
            ? revision.snapshot.localizations
            : placeLocalizations.filter(({ placeId }) => placeId === place.id);
          return localizationRows.some(
            ({ locale, name }) => isLocale(locale) && name.trim().length > 0,
          );
        },
      ).length,
    }),
  );
  const media = await Promise.all(
    discoverableCities.map(({ id }) => getPublicMediaSnapshot(id, [], [])),
  );
  return discoverableCities.map((city, index) => {
    const summary = {
      city: {
        slug: city.slug,
        ...(city.countryCode ? { countryCode: city.countryCode } : {}),
        ...(city.timezone ? { timezone: city.timezone } : {}),
        content: Object.fromEntries(
          localizations
            .filter(
              ({ cityId, locale, name }) =>
                cityId === city.id &&
                isLocale(locale) &&
                name.trim().length > 0,
            )
            .map((localization) => [
              localization.locale,
              {
                name: localization.name,
                ...(localization.shortDescription
                  ? { shortDescription: localization.shortDescription }
                  : {}),
                ...(localization.description
                  ? { description: localization.description }
                  : {}),
              },
            ]),
        ),
      },
      media: media[index]?.city ?? [],
    } satisfies PublicCitySummary;
    return summary;
  });
}

function getCodeSnapshot(citySlug: string): PublicCitySnapshot {
  if (citySlug !== "lubeck") {
    throw new PublicContentNotFoundError(`Canonical code content is unavailable for ${citySlug}.`);
  }
  return {
    city: {
      slug: "lubeck",
      countryCode: cities.lubeck.countryCode,
      timezone: cities.lubeck.timezone,
      content: {
        ...cities.lubeck.legacyContent,
      },
    },
    places: lubeckPlaces,
    tours: [{
      slug: "historic-center-walk",
      estimatedDurationMinutes: cities.lubeck.estimatedMinutes,
      content: Object.fromEntries(
        lubeckEditorialLocales.map((locale) => {
          return [locale, {
            title: getLubeckEditorial(locale)["explore.historicCenter"],
            shortDescription: getLubeckEditorial(locale)["explore.walkingTour"],
          }];
        }),
      ),
      stops: lubeckLandmarks.map((place, index) => ({
        placeSlug: place.slug,
        position: index + 1,
        visitDurationMinutes: place.durationMinutes,
      })),
    }],
  };
}

function getCodeCitySummary(): PublicCitySummary {
  return {
    city: {
      slug: cities.lubeck.slug,
      countryCode: cities.lubeck.countryCode,
      timezone: cities.lubeck.timezone,
      content: Object.fromEntries(
        lubeckEditorialLocales.map((locale) => {
          return [
            locale,
            {
              name: cities.lubeck.name,
              shortDescription: getLubeckEditorial(locale)["home.featuredCityDescription"],
              ...(cities.lubeck.legacyContent[
                locale as keyof typeof cities.lubeck.legacyContent
              ]
                ? {
                    description:
                      cities.lubeck.legacyContent[
                        locale as keyof typeof cities.lubeck.legacyContent
                      ].description,
                  }
                : {}),
            },
          ];
        }),
      ),
    },
  };
}

function assertCompleteSnapshot(snapshot: PublicCitySnapshot) {
  if (Object.keys(snapshot.city.content).length === 0) {
    throw new Error("Published city snapshot has no authored localization.");
  }
  if (snapshot.places.some((place) => Object.keys(place.content).length === 0)) {
    throw new Error("Published place snapshot is incomplete.");
  }
  if (snapshot.places.length === 0) {
    throw new Error("Published city has no traveler-visible places.");
  }
  const placeSlugs = new Set(snapshot.places.map(({ slug }) => slug));
  assertPublishedTourGraph(
    snapshot.tours,
    placeSlugs,
    snapshot.city.slug === "lubeck"
      ? { slug: "historic-center-walk", stopSlugs: lubeckLandmarks.map(({ slug }) => slug) }
      : undefined,
  );
  if (
    snapshot.tours.some(
      (tour) =>
        Object.keys(tour.content).length === 0 ||
        tour.stops.some(({ placeSlug }) => !placeSlugs.has(placeSlug)),
    )
  ) {
    throw new Error("Published tour snapshot is inconsistent.");
  }
}

function publicMediaForLocale(
  media: readonly PublicMedia[],
  requestedLocale: Locale,
): readonly PublicMedia[] {
  return media.flatMap((item) => {
    if (item.locale !== undefined && item.locale !== requestedLocale) return [];
    return [{
      assetKey: item.assetKey,
      kind: item.kind,
      purpose: item.purpose,
      url: item.url,
      mimeType: item.mimeType,
      ...(item.sizeBytes !== undefined ? { sizeBytes: item.sizeBytes } : {}),
      ...(item.width !== undefined ? { width: item.width } : {}),
      ...(item.height !== undefined ? { height: item.height } : {}),
      ...(item.kind === "image" && item.url.startsWith("/api/media/")
        ? { variants: item.variants ?? publicMediaImageVariants(item.assetKey) }
        : item.variants ? { variants: item.variants } : {}),
      ...(item.durationSeconds !== undefined
        ? { durationSeconds: item.durationSeconds }
        : {}),
      ...(item.locale ? { locale: item.locale } : {}),
      ...(item.attribution
        ? {
            attribution: {
              text: item.attribution.text,
              ...(item.attribution.creator
                ? { creator: item.attribution.creator }
                : {}),
            },
          }
        : {}),
      ...(item.externalVideo ? { externalVideo: item.externalVideo } : {}),
    } satisfies PublicMedia];
  });
}

/** #499: no sign-in, purchase or Premium needed for this place. */
/** A City Pass walk shows its size, not its route. Pass holders get the stops from the commerce API. */
function publicStops(tour: PublicTour) {
  if (!tour.requiresCityPass) return { stops: tour.stops };
  const { visitMinutes } = publishedRouteTiming(tour);
  return {
    stops: [],
    cityPass: { stopCount: tour.stops.length, ...(visitMinutes === undefined ? {} : { visitMinutes }) },
  };
}

export function isFreePlace(snapshot: PublicCitySnapshot, slug: string): boolean {
  return snapshot.partners?.freePlaces.includes(slug) ?? false;
}

function partnerBranding(partners: Readonly<Record<string, PublicPartner>> | undefined, slug: string) {
  const partner = partners && Object.hasOwn(partners, slug) ? partners[slug] : undefined;
  return partner ? { partner } : {};
}

function publishedPractical(source: Readonly<{
  practicalInfo?: PlacePracticalInfo | null;
  practicalInfoVerifiedAt?: string | null;
  mustSee?: boolean | null;
  practicalKind?: PracticalKind | null;
}>) {
  return {
    ...(source.practicalInfo ? { practicalInfo: source.practicalInfo } : {}),
    ...(source.practicalInfoVerifiedAt ? { practicalInfoVerifiedAt: source.practicalInfoVerifiedAt } : {}),
    ...(source.mustSee ? { mustSee: true as const } : {}),
    ...(source.practicalKind ? { practicalKind: source.practicalKind } : {}),
  };
}
