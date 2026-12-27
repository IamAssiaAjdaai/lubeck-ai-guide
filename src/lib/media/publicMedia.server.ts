import "server-only";

import { and, asc, eq, exists, inArray, isNull, ne, or, sql } from "drizzle-orm";

import type { Place } from "@/data/places";
import { getDb } from "@/db/client";
import { blogPostsTable } from "@/db/blogSchema";
import {
  citiesTable,
  cityMediaTable,
  mediaAssetRightsTable,
  mediaAssetsTable,
  partnersTable,
  placeMediaTable,
  placeRevisionsTable,
  placesTable,
  tourMediaTable,
  toursTable,
  type MediaAssetRightsRow,
  type MediaAssetRow,
} from "@/db/schema";
import { isLocale, type Locale } from "@/lib/i18n";
import { freePlaceAudioCondition, freeTourAudioCondition } from "@/lib/partners/freeAccess.server";
import { isMediaRightsCleared } from "@/lib/media/rights";
import { publicMediaImageVariants } from "@/lib/media/imageVariants";
import type { MediaEntityType, MediaPurpose, PublicMedia } from "@/lib/media/types";

type PublicAttachment = Readonly<{
  purpose: MediaPurpose;
  position: number;
  locale: string;
}>;
type PublicMediaRow = Readonly<{
  attachment: PublicAttachment;
  asset: MediaAssetRow;
  rights: MediaAssetRightsRow | null;
}>;

export async function getPublicMediaForEntity(
  entityType: MediaEntityType,
  entityId: number,
): Promise<readonly PublicMedia[]> {
  const cityId = await getPublishedEntityCityId(entityType, entityId);
  if (!cityId) return [];
  const db = getDb();
  let rows: PublicMediaRow[];
  if (entityType === "city") {
    rows = await db.select({ attachment: cityMediaTable, asset: mediaAssetsTable, rights: mediaAssetRightsTable }).from(cityMediaTable).innerJoin(mediaAssetsTable, eq(cityMediaTable.mediaAssetId, mediaAssetsTable.id)).leftJoin(mediaAssetRightsTable, eq(mediaAssetRightsTable.mediaAssetId, mediaAssetsTable.id)).where(and(eq(cityMediaTable.cityId, entityId), eq(mediaAssetsTable.cityId, cityId), eq(mediaAssetsTable.approvalStatus, "approved"), eq(mediaAssetsTable.accessLevel, "public"))).orderBy(asc(cityMediaTable.purpose), asc(cityMediaTable.locale), asc(cityMediaTable.position));
  } else if (entityType === "place") {
    rows = await db.select({ attachment: placeMediaTable, asset: mediaAssetsTable, rights: mediaAssetRightsTable }).from(placeMediaTable).innerJoin(mediaAssetsTable, eq(placeMediaTable.mediaAssetId, mediaAssetsTable.id)).leftJoin(mediaAssetRightsTable, eq(mediaAssetRightsTable.mediaAssetId, mediaAssetsTable.id)).where(and(eq(placeMediaTable.placeId, entityId), eq(mediaAssetsTable.cityId, cityId), eq(mediaAssetsTable.approvalStatus, "approved"), eq(mediaAssetsTable.accessLevel, "public"))).orderBy(asc(placeMediaTable.purpose), asc(placeMediaTable.locale), asc(placeMediaTable.position));
  } else {
    rows = await db.select({ attachment: tourMediaTable, asset: mediaAssetsTable, rights: mediaAssetRightsTable }).from(tourMediaTable).innerJoin(mediaAssetsTable, eq(tourMediaTable.mediaAssetId, mediaAssetsTable.id)).leftJoin(mediaAssetRightsTable, eq(mediaAssetRightsTable.mediaAssetId, mediaAssetsTable.id)).where(and(eq(tourMediaTable.tourId, entityId), eq(mediaAssetsTable.cityId, cityId), eq(mediaAssetsTable.approvalStatus, "approved"), eq(mediaAssetsTable.accessLevel, "public"))).orderBy(asc(tourMediaTable.purpose), asc(tourMediaTable.locale), asc(tourMediaTable.position));
  }
  return rowsToPublicMedia(rows);
}

const NO_FREE_CONTENT = { placeIds: new Set<number>(), tourIds: new Set<number>() };

export async function getPublicMediaSnapshot(
  cityId: number,
  placeIds: readonly number[],
  tourIds: readonly number[],
  /** #499: content of active partners, whose premium audio is free for travelers. */
  free: Readonly<{ placeIds: ReadonlySet<number>; tourIds: ReadonlySet<number> }> = NO_FREE_CONTENT,
) {
  const db = getDb();
  const placeAccess = free.placeIds.size === 0 ? eq(mediaAssetsTable.accessLevel, "public")
    : or(eq(mediaAssetsTable.accessLevel, "public"), inArray(placeMediaTable.placeId, [...free.placeIds]));
  const tourAccess = free.tourIds.size === 0 ? eq(mediaAssetsTable.accessLevel, "public")
    : or(eq(mediaAssetsTable.accessLevel, "public"), inArray(tourMediaTable.tourId, [...free.tourIds]));
  const [cityRows, placeRows, tourRows] = await Promise.all([
    db.select({ attachment: cityMediaTable, asset: mediaAssetsTable, rights: mediaAssetRightsTable }).from(cityMediaTable).innerJoin(mediaAssetsTable, eq(cityMediaTable.mediaAssetId, mediaAssetsTable.id)).leftJoin(mediaAssetRightsTable, eq(mediaAssetRightsTable.mediaAssetId, mediaAssetsTable.id)).where(and(eq(cityMediaTable.cityId, cityId), eq(mediaAssetsTable.approvalStatus, "approved"), eq(mediaAssetsTable.accessLevel, "public"))).orderBy(asc(cityMediaTable.purpose), asc(cityMediaTable.locale), asc(cityMediaTable.position)),
    placeIds.length === 0 ? Promise.resolve([]) : db.select({ attachment: placeMediaTable, asset: mediaAssetsTable, rights: mediaAssetRightsTable }).from(placeMediaTable).innerJoin(mediaAssetsTable, eq(placeMediaTable.mediaAssetId, mediaAssetsTable.id)).leftJoin(mediaAssetRightsTable, eq(mediaAssetRightsTable.mediaAssetId, mediaAssetsTable.id)).where(and(inArray(placeMediaTable.placeId, [...placeIds]), eq(mediaAssetsTable.cityId, cityId), eq(mediaAssetsTable.approvalStatus, "approved"), placeAccess)).orderBy(asc(placeMediaTable.placeId), asc(placeMediaTable.purpose), asc(placeMediaTable.locale), asc(placeMediaTable.position)),
    tourIds.length === 0 ? Promise.resolve([]) : db.select({ attachment: tourMediaTable, asset: mediaAssetsTable, rights: mediaAssetRightsTable }).from(tourMediaTable).innerJoin(mediaAssetsTable, eq(tourMediaTable.mediaAssetId, mediaAssetsTable.id)).leftJoin(mediaAssetRightsTable, eq(mediaAssetRightsTable.mediaAssetId, mediaAssetsTable.id)).where(and(inArray(tourMediaTable.tourId, [...tourIds]), eq(mediaAssetsTable.cityId, cityId), eq(mediaAssetsTable.approvalStatus, "approved"), tourAccess)).orderBy(asc(tourMediaTable.tourId), asc(tourMediaTable.purpose), asc(tourMediaTable.locale), asc(tourMediaTable.position)),
  ]);
  return {
    city: rowsToPublicMedia(cityRows),
    places: new Map(placeIds.map((id) => [id, rowsToPublicMedia(placeRows.filter(({ attachment }) => attachment.placeId === id), free.placeIds.has(id))] as const)),
    tours: new Map(tourIds.map((id) => [id, rowsToPublicMedia(tourRows.filter(({ attachment }) => attachment.tourId === id), free.tourIds.has(id))] as const)),
  };
}

export type PublicMediaDeliveryAsset = Readonly<{
  objectKey: string;
  kind: MediaAssetRow["kind"];
  mimeType: string;
  sizeBytes: number;
  /** Premium file that is free only while its walk or partnership makes it so. */
  freePremium?: true;
}>;

export async function getPublicMediaDeliveryAsset(
  assetKey: string,
): Promise<PublicMediaDeliveryAsset | undefined> {
  if (!isMediaAssetKey(assetKey)) return undefined;
  const db = getDb();
  const [asset] = await db
    .select({
      id: mediaAssetsTable.id,
      cityId: mediaAssetsTable.cityId,
      objectKey: mediaAssetsTable.objectKey,
      kind: mediaAssetsTable.kind,
      accessLevel: mediaAssetsTable.accessLevel,
      mimeType: mediaAssetsTable.mimeType,
      sizeBytes: mediaAssetsTable.sizeBytes,
    })
    .from(mediaAssetsTable)
    .where(
      and(
        eq(mediaAssetsTable.assetKey, assetKey),
        eq(mediaAssetsTable.sourceType, "upload"),
        eq(mediaAssetsTable.approvalStatus, "approved"),
        isNull(mediaAssetsTable.archivedAt),
      ),
    )
    .limit(1);
  if (!asset?.objectKey || !asset.sizeBytes || asset.sizeBytes <= 0) {
    return undefined;
  }
  // Premium files stay behind the entitlement route, except audio of an
  // active partner or a free walk. Only place and walk usages can make one free.
  const premium = asset.accessLevel !== "public";
  if (premium && asset.kind !== "audio") return undefined;

  const [cityUsage, placeUsage, tourUsage, partnerUsage, blogUsage] = await Promise.all([
    premium ? [] : db
      .select({ id: cityMediaTable.id })
      .from(cityMediaTable)
      .innerJoin(citiesTable, eq(cityMediaTable.cityId, citiesTable.id))
      .where(
        and(
          eq(cityMediaTable.mediaAssetId, asset.id),
          eq(cityMediaTable.cityId, asset.cityId),
          or(
            ne(cityMediaTable.purpose, "audio"),
            eq(cityMediaTable.position, 0),
          ),
          eq(citiesTable.publicationStatus, "published"),
        ),
      )
      .limit(1),
    db
      .select({ id: placeMediaTable.id })
      .from(placeMediaTable)
      .innerJoin(placesTable, eq(placeMediaTable.placeId, placesTable.id))
      .innerJoin(citiesTable, eq(placesTable.cityId, citiesTable.id))
      .where(
        and(
          eq(placeMediaTable.mediaAssetId, asset.id),
          eq(placesTable.cityId, asset.cityId),
          or(
            ne(placeMediaTable.purpose, "audio"),
            eq(placeMediaTable.position, 0),
          ),
          publicPlaceCondition(db),
          eq(citiesTable.publicationStatus, "published"),
          ...(premium ? [eq(placeMediaTable.purpose, "audio"), freePlaceAudioCondition(db)] : []),
        ),
      )
      .limit(1),
    db
      .select({ id: tourMediaTable.id })
      .from(tourMediaTable)
      .innerJoin(toursTable, eq(tourMediaTable.tourId, toursTable.id))
      .innerJoin(citiesTable, eq(toursTable.cityId, citiesTable.id))
      .where(
        and(
          eq(tourMediaTable.mediaAssetId, asset.id),
          eq(toursTable.cityId, asset.cityId),
          or(
            ne(tourMediaTable.purpose, "audio"),
            eq(tourMediaTable.position, 0),
          ),
          eq(toursTable.publicationStatus, "published"),
          eq(citiesTable.publicationStatus, "published"),
          ...(premium ? [eq(tourMediaTable.purpose, "audio"), freeTourAudioCondition(db)] : []),
        ),
      )
      .limit(1),
    // #487: logo of an active partner, from the approved profile only.
    premium ? [] : db
      .select({ id: partnersTable.id })
      .from(partnersTable)
      .innerJoin(citiesTable, eq(partnersTable.cityId, citiesTable.id))
      .where(
        and(
          sql`(${partnersTable.publishedProfile}->>'logoMediaAssetId')::int = ${asset.id}`,
          eq(partnersTable.cityId, asset.cityId),
          isNull(partnersTable.endedAt),
          eq(citiesTable.publicationStatus, "published"),
        ),
      )
      .limit(1),
    // #645: cover of a published blog post, only with verified rights.
    premium || asset.kind !== "image" ? [] : db
      .select({ id: blogPostsTable.id })
      .from(blogPostsTable)
      .innerJoin(mediaAssetRightsTable, eq(mediaAssetRightsTable.mediaAssetId, blogPostsTable.coverMediaAssetId))
      .where(
        and(
          eq(blogPostsTable.coverMediaAssetId, asset.id),
          eq(blogPostsTable.status, "published"),
          sql`${mediaAssetRightsTable.verifiedAt} is not null`,
        ),
      )
      .limit(1),
  ]);
  if (!cityUsage[0] && !placeUsage[0] && !tourUsage[0] && !partnerUsage[0] && !blogUsage[0]) return undefined;
  return {
    objectKey: asset.objectKey,
    kind: asset.kind,
    mimeType: asset.mimeType,
    sizeBytes: asset.sizeBytes,
    ...(premium ? { freePremium: true as const } : {}),
  };
}

export function applicationMediaPath(assetKey: string): string {
  return `/api/media/${encodeURIComponent(assetKey)}`;
}

export function resolvePlaceMedia(
  place: Pick<Place, "image" | "audio">,
  cmsMedia: readonly PublicMedia[],
  locale: Locale,
) {
  const cmsImage = cmsMedia.find((media) => media.kind === "image" && ["hero", "card"].includes(media.purpose));
  const cmsAudio = cmsMedia.find((media) => media.kind === "audio" && media.purpose === "audio" && media.locale === locale);
  return {
    image: cmsImage?.url ?? place.image,
    audio: cmsAudio?.url ?? place.audio?.[locale],
    gallery: cmsMedia.filter((media) => media.kind === "image" && media.purpose === "gallery"),
    videos: cmsMedia.filter((media) => media.kind === "video"),
  };
}

export function rowsToPublicMedia(rows: readonly PublicMediaRow[], freeAudio = false): PublicMedia[] {
  return rows.flatMap(({ attachment, asset, rights }) => {
    if (asset.archivedAt) return [];
    if (asset.accessLevel !== "public" && !(freeAudio && asset.kind === "audio" && attachment.purpose === "audio")) return [];
    if (attachment.purpose === "audio" && attachment.position !== 0) return [];
    const locale = isLocale(attachment.locale) ? attachment.locale : undefined;
    let url: string | null | undefined;
    if (asset.sourceType === "external") url = asset.canonicalUrl;
    else if (asset.objectKey) url = applicationMediaPath(asset.assetKey);
    if (!url) return [];
    return [{
      assetKey: asset.assetKey,
      kind: asset.kind,
      purpose: attachment.purpose,
      url,
      mimeType: asset.mimeType,
      ...(asset.sizeBytes !== null ? { sizeBytes: asset.sizeBytes } : {}),
      ...(asset.width !== null ? { width: asset.width } : {}),
      ...(asset.height !== null ? { height: asset.height } : {}),
      ...(asset.kind === "image" && asset.sourceType === "upload"
        ? { variants: publicMediaImageVariants(asset.assetKey) }
        : {}),
      ...(asset.durationSeconds !== null ? { durationSeconds: asset.durationSeconds } : {}),
      ...(locale ? { locale } : {}),
      ...(isMediaRightsCleared(rights) && rights?.attributionRequired && rights.attributionText
        ? {
            attribution: {
              text: rights.attributionText,
              ...(rights.creator ? { creator: rights.creator } : {}),
            },
          }
        : {}),
      ...(asset.sourceType === "external" && asset.externalVideoProvider && asset.externalVideoId && asset.canonicalUrl ? { externalVideo: { provider: asset.externalVideoProvider, videoId: asset.externalVideoId, canonicalUrl: asset.canonicalUrl } } : {}),
    } satisfies PublicMedia];
  });
}

function isMediaAssetKey(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

async function getPublishedEntityCityId(entityType: MediaEntityType, entityId: number): Promise<number | undefined> {
  const db = getDb();
  if (entityType === "city") {
    const [city] = await db.select({ id: citiesTable.id }).from(citiesTable).where(and(eq(citiesTable.id, entityId), eq(citiesTable.publicationStatus, "published"))).limit(1);
    return city?.id;
  }
  if (entityType === "place") {
    const [place] = await db.select({ cityId: placesTable.cityId }).from(placesTable).innerJoin(citiesTable, eq(placesTable.cityId, citiesTable.id)).where(and(eq(placesTable.id, entityId), publicPlaceCondition(db), eq(citiesTable.publicationStatus, "published"))).limit(1);
    return place?.cityId;
  }
  const [tour] = await db.select({ cityId: toursTable.cityId }).from(toursTable).innerJoin(citiesTable, eq(toursTable.cityId, citiesTable.id)).where(and(eq(toursTable.id, entityId), eq(toursTable.publicationStatus, "published"), eq(citiesTable.publicationStatus, "published"))).limit(1);
  return tour?.cityId;
}

function publicPlaceCondition(db: ReturnType<typeof getDb>) {
  return and(
    ne(placesTable.publicationStatus, "archived"),
    or(
      eq(placesTable.publicationStatus, "published"),
      exists(
        db
          .select({ id: placeRevisionsTable.id })
          .from(placeRevisionsTable)
          .where(
            and(
              eq(placeRevisionsTable.placeId, placesTable.id),
              eq(placeRevisionsTable.isCurrent, true),
            ),
          ),
      ),
    ),
  );
}
