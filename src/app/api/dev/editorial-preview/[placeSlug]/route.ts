import { timingSafeEqual } from "node:crypto";
import { readFile } from "node:fs/promises";
import { and, desc, eq, isNull } from "drizzle-orm";
import { getDb } from "@/db/client";
import { citiesTable, mediaAssetsTable, placesTable } from "@/db/schema";
import { getCmsCity, getCmsPlace, listCmsPlaces, listCmsTours } from "@/lib/admin/content/repository.server";
import { listEntityMedia } from "@/lib/media/repository.server";
import { deliverPrivateMediaObject } from "@/lib/media/mediaDelivery.server";
import { shouldUseLocalFilesystemMediaStorage } from "@/lib/media/storage/storage.server";

export const runtime = "nodejs";
const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" };
const locales = new Set(["de", "en", "da", "es", "nl", "sv"]);
const loopback = new Set(["localhost", "127.0.0.1", "[::1]"]);
const unavailable = () => new Response(null, { status: 404, headers });

async function authorized(request: Request, url: URL) {
  if (
    process.env.NODE_ENV !== "development" ||
    !loopback.has(url.hostname) ||
    !shouldUseLocalFilesystemMediaStorage(process.env)
  ) return false;
  try {
    const db = new URL(process.env.DATABASE_URL ?? "");
    if (!loopback.has(db.hostname) || db.pathname !== "/citywalk_editorial_rehearsal" || db.search) return false;
    const token = (await readFile(".citywalk/editorial-preview-token", "utf8")).trim();
    const supplied = request.headers.get("Authorization");
    if (!/^[a-f0-9]{64}$/.test(token) || !supplied || !/^Bearer [a-f0-9]{64}$/.test(supplied)) return false;
    return timingSafeEqual(Buffer.from(supplied.slice(7)), Buffer.from(token));
  } catch {
    return false;
  }
}

export async function GET(request: Request, { params }: { params: Promise<{ placeSlug: string }> }) {
  const url = new URL(request.url);
  if (!await authorized(request, url)) return unavailable();
  const locale = url.searchParams.get("locale") ?? "";
  if (!locales.has(locale)) return unavailable();
  const { placeSlug } = await params;
  if (!/^[a-z0-9-]+$/.test(placeSlug)) return unavailable();
  const db = getDb();
  const [cityIdentity] = await db.select({ id: citiesTable.id }).from(citiesTable)
    .where(eq(citiesTable.slug, "lubeck")).limit(1);
  const cmsCity = cityIdentity && await getCmsCity(cityIdentity.id);
  const cityCopy = cmsCity?.localizations.find(item => item.locale === locale);
  if (!cmsCity || cmsCity.publicationStatus === "archived" || !cityCopy) return unavailable();
  const localized = { requestedLocale: locale, resolvedLocale: locale, didFallback: false };
  const city = {
    slug: cmsCity.slug, timezone: cmsCity.timezone, countryCode: cmsCity.countryCode,
    ...localized, media: [],
    content: { name: cityCopy.name, shortDescription: cityCopy.shortDescription, description: cityCopy.description },
  };
  if (placeSlug === "cities") {
    return Response.json({ cities: [{
      slug: city.slug, timezone: city.timezone, countryCode: city.countryCode,
      name: cityCopy.name, shortDescription: cityCopy.shortDescription, ...localized, media: [],
    }] }, { headers });
  }
  if (placeSlug === "city" || placeSlug === "seasonal") {
    const [rows, tourRows] = await Promise.all([listCmsPlaces(), listCmsTours()]);
    const places = rows.flatMap(place => {
      const copy = place.localizations.find(item => item.locale === locale);
      if (place.cityId !== cmsCity.id || !copy || place.publicationStatus === "archived") return [];
      return [placeDto(place, copy)];
    });
    const permanent = places.filter(place => place.status !== "seasonal");
    const placeSlugs = new Map(rows.filter(place => permanent.some(item => item.slug === place.slug) &&
      place.cityId === cmsCity.id).map(place => [place.id, place.slug]));
    const tours = tourRows.flatMap(tour => {
      const copy = tour.localizations.find(item => item.locale === locale);
      if (tour.cityId !== cmsCity.id || !copy || tour.publicationStatus === "archived") return [];
      const stops = tour.stops.flatMap(stop => {
        const placeSlug = placeSlugs.get(stop.placeId);
        return placeSlug ? [{ placeSlug, position: stop.position,
          visitDurationMinutes: stop.visitDurationMinutes ?? undefined }] : [];
      });
      if (!stops.length || stops.length !== tour.stops.length) return [];
      return [{
        slug: tour.slug, estimatedDurationMinutes: tour.estimatedDurationMinutes ?? undefined,
        stops, media: [], ...localized,
        content: { title: copy.title, shortDescription: copy.shortDescription, description: copy.description },
      }];
    });
    return Response.json({
      city, places: placeSlug === "city" ? permanent : [],
      seasonalExperiences: places.filter(place => place.status === "seasonal"),
      tours: placeSlug === "city" ? tours : [],
    }, { headers });
  }
  const [identity] = await db.select({ id: placesTable.id }).from(placesTable)
    .innerJoin(citiesTable, eq(citiesTable.id, placesTable.cityId))
    .where(and(eq(citiesTable.slug, "lubeck"), eq(placesTable.slug, placeSlug))).limit(1);
  const place = identity && await getCmsPlace(identity.id);
  if (!place || place.publicationStatus === "archived") return unavailable();
  const copy = place.localizations.find((item) => item.locale === locale);
  if (!copy) return unavailable();

  const requestedAsset = url.searchParams.get("audio");
  const attachments = await listEntityMedia("place", place.id);
  const candidates = attachments
    .filter(({ attachment }) => attachment.purpose === "audio" && attachment.locale === locale)
    .sort((a, b) => Number(b.attachment.position === 1) - Number(a.attachment.position === 1))
    .map(({ asset }) => asset);
  // The two workshop uploads use the existing place:locale.mp3 naming
  // convention and have no attachment yet. Never select by locale alone.
  const unlinked = await db.select().from(mediaAssetsTable).where(and(
    eq(mediaAssetsTable.cityId, place.cityId),
    eq(mediaAssetsTable.kind, "audio"),
    eq(mediaAssetsTable.locale, locale),
    eq(mediaAssetsTable.originalFilename, place.slug + ":" + locale + ".mp3"),
    isNull(mediaAssetsTable.archivedAt),
  )).orderBy(desc(mediaAssetsTable.id));
  const audio = [...candidates, ...unlinked].find((asset) =>
    asset.cityId === place.cityId && asset.kind === "audio" && asset.locale === locale &&
    asset.sourceType === "upload" && asset.storageProvider === "local-filesystem" &&
    (asset.approvalStatus === "pending_review" || asset.approvalStatus === "approved") &&
    !asset.archivedAt && asset.objectKey && asset.sizeBytes && asset.sizeBytes > 0 &&
    asset.mimeType === "audio/mpeg" && (!requestedAsset || requestedAsset === asset.assetKey),
  );
  if (requestedAsset !== null) {
    if (!audio?.objectKey || !audio.sizeBytes) return unavailable();
    return deliverPrivateMediaObject(request, {
      objectKey: audio.objectKey, mimeType: audio.mimeType, sizeBytes: audio.sizeBytes,
    }, "Local editorial preview");
  }
  return Response.json({
    city,
    place: {
      ...placeDto(place, copy),
      media: audio ? [{
        assetKey: audio.assetKey, kind: "audio", purpose: "audio", locale,
        url: url.pathname + "?" + new URLSearchParams({ locale, audio: audio.assetKey }),
        mimeType: audio.mimeType, durationSeconds: audio.durationSeconds,
      }] : [],
    },
    verifiedSources: place.sourceLinks.map(({ source }) => ({ label: source.title, url: source.canonicalUrl, verifiedAt: source.verifiedAt })),
  }, { headers });
}

type PreviewPlace = Awaited<ReturnType<typeof listCmsPlaces>>[number];
function placeDto(place: PreviewPlace, copy: PreviewPlace["localizations"][number]) {
  const locale = copy.locale;
  return {
    slug: place.slug, category: place.category,
    coordinates: { lat: place.latitude, lng: place.longitude },
    durationMinutes: place.durationMinutes, environment: place.environment,
    pricing: place.pricing, status: place.status, season: place.season,
    practicalInfo: place.practicalInfo, practicalInfoVerifiedAt: place.practicalInfoVerifiedAt,
    mustSee: place.mustSee, practicalKind: place.practicalKind,
    tags: place.tags.map(({ slug }) => slug), media: [],
    requestedLocale: locale, resolvedLocale: locale, didFallback: false,
    content: {
      name: copy.name, shortDescription: copy.shortDescription,
      description: copy.description, story: copy.story, visitNote: copy.visitNotes, facts: copy.facts,
    },
  };
}
