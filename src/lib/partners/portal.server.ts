import "server-only";

import { and, asc, desc, eq, ne } from "drizzle-orm";

import { getDb } from "@/db/client";
import {
  mediaAssetRightsTable,
  mediaAssetsTable,
  partnerMediaTable,
  placeLocalizationsTable,
  placeMediaTable,
  placeRevisionsTable,
  placesTable,
  tourLocalizationsTable,
  toursTable,
  type MediaAssetRow,
} from "@/db/schema";
import type { Checklist } from "@/lib/admin/content/checklist";
import { loadPlaceChecklist } from "@/lib/admin/content/checklist.server";
import {
  CmsContentIntegrityError,
  CmsContentNotFoundError,
  createCmsPlaceInTransaction,
  getCmsPlace,
  setCmsPublicationStatus,
  updateCmsPlaceInTransaction,
} from "@/lib/admin/content/repository.server";
import type { PlaceInput } from "@/lib/admin/content/validation";
import { attachMedia } from "@/lib/media/repository.server";
import { isMediaRightsCleared } from "@/lib/media/rights";
import { saveMediaAssetRights } from "@/lib/media/rightsRepository.server";
import { createUploadIntentAs, finalizeUploadAs } from "@/lib/media/service.server";
import { getMediaObjectStore } from "@/lib/media/storage/storage.server";
import { MediaIntegrityError, MediaNotFoundError, MediaValidationError } from "@/lib/media/types";
import { requirePartner, requirePartnerDraftAccess, requirePartnerEditor, type PartnerContext } from "@/lib/partners/access.server";
import { partnerPlaceInput } from "@/lib/partners/placeInput";
import { loadPublicPartners } from "@/lib/partners/public.server";
import { submitPartner, updatePartner } from "@/lib/partners/repository.server";
import { validatePartnerInput } from "@/lib/partners/validation";

type Fields = Readonly<Record<string, unknown>>;
type Tx = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];

const MAX_OPEN_UPLOADS = 50;
/** The parts of the publishing checklist a partner can fix; CITYWALK does the rest. */
const PARTNER_CHECKS = new Set(["text", "description"]);

function preferred<T extends Readonly<{ locale: string }>>(rows: readonly T[]): T | undefined {
  return rows.find(({ locale }) => locale === "en") ?? rows.find(({ locale }) => locale === "de") ?? rows[0];
}

/** Draft text, or an edit of a place whose approved version stays live. */
function isEditable(status: string, hasLiveVersion: boolean) {
  return status === "draft" || (status === "published" && hasLiveVersion);
}

export async function getPortalOverview() {
  const context = await requirePartner();
  const { partner } = context;
  const db = getDb();
  const [live, places, placeTexts, revisions, tours, tourTexts, photos] = await Promise.all([
    loadPublicPartners(partner.cityId, [partner.id]),
    db.select().from(placesTable).where(eq(placesTable.partnerId, partner.id)).orderBy(asc(placesTable.slug)),
    db.select({ placeId: placeLocalizationsTable.placeId, locale: placeLocalizationsTable.locale, name: placeLocalizationsTable.name })
      .from(placeLocalizationsTable).innerJoin(placesTable, eq(placeLocalizationsTable.placeId, placesTable.id))
      .where(eq(placesTable.partnerId, partner.id)),
    db.select({ placeId: placeRevisionsTable.placeId, snapshot: placeRevisionsTable.snapshot })
      .from(placeRevisionsTable).innerJoin(placesTable, eq(placeRevisionsTable.placeId, placesTable.id))
      .where(and(eq(placesTable.partnerId, partner.id), eq(placeRevisionsTable.isCurrent, true))),
    db.select().from(toursTable).where(eq(toursTable.partnerId, partner.id)).orderBy(asc(toursTable.slug)),
    db.select({ tourId: tourLocalizationsTable.tourId, locale: tourLocalizationsTable.locale, title: tourLocalizationsTable.title })
      .from(tourLocalizationsTable).innerJoin(toursTable, eq(tourLocalizationsTable.tourId, toursTable.id))
      .where(eq(toursTable.partnerId, partner.id)),
    listPhotos(partner.id),
  ]);
  // Viewers see published content only: names come from the approved version.
  const drafts = context.role === "partner_editor";
  return {
    ...context,
    live: live.get(partner.id),
    places: places.map((place) => {
      const approved = revisions.find(({ placeId }) => placeId === place.id);
      const texts: readonly Readonly<{ locale: string; name: string }>[] = !drafts && approved ? approved.snapshot.localizations : placeTexts.filter(({ placeId }) => placeId === place.id);
      return {
        id: place.id,
        name: preferred(texts)?.name ?? place.slug,
        status: place.publicationStatus,
        live: place.publicationStatus !== "archived" && (place.publicationStatus === "published" || approved !== undefined),
      };
    }).filter((place) => drafts || place.live),
    tours: tours.map((tour) => ({
      id: tour.id,
      title: preferred(tourTexts.filter(({ tourId }) => tourId === tour.id))?.title ?? tour.slug,
      status: tour.publicationStatus,
    })).filter(({ status }) => drafts || status === "published"),
    photos: drafts ? photos : [],
    logoOptions: photos.filter(({ id, status }) => status === "approved" || id === partner.logoMediaAssetId),
  };
}

async function listPhotos(partnerId: number) {
  const rows = await getDb()
    .select({ asset: mediaAssetsTable, rights: mediaAssetRightsTable })
    .from(partnerMediaTable)
    .innerJoin(mediaAssetsTable, eq(partnerMediaTable.mediaAssetId, mediaAssetsTable.id))
    .leftJoin(mediaAssetRightsTable, eq(mediaAssetRightsTable.mediaAssetId, mediaAssetsTable.id))
    .where(and(eq(partnerMediaTable.partnerId, partnerId), ne(mediaAssetsTable.approvalStatus, "archived")))
    .orderBy(desc(mediaAssetsTable.createdAt), desc(mediaAssetsTable.id));
  return rows.map(({ asset, rights }) => ({
    id: asset.id, filename: asset.originalFilename, status: asset.approvalStatus, rightsChecked: isMediaRightsCleared(rights),
  }));
}

export async function savePortalProfile(fields: Fields, expectedUpdatedAt: string) {
  const { partner, user } = await requirePartnerEditor();
  const input = validatePartnerInput({
    ...fields,
    // Identity belongs to CITYWALK, whatever the request contains.
    cityId: partner.cityId, slug: partner.slug, type: partner.type,
  });
  if (input.logoMediaAssetId && input.logoMediaAssetId !== partner.logoMediaAssetId) {
    await requireOwnAsset(partner.id, input.logoMediaAssetId);
  }
  return updatePartner(partner.id, input, user.id, expectedUpdatedAt);
}

export async function submitPortalProfile() {
  const { partner, user } = await requirePartnerEditor();
  return submitPartner(partner.id, user.id);
}

/** Someone else's place is reported as missing, so ids reveal nothing. */
async function loadOwnPlace(context: PartnerContext, id: number) {
  const place = await getCmsPlace(id);
  if (!place || place.partnerId !== context.partner.id) throw new CmsContentNotFoundError("Place");
  return place;
}

export async function getPortalPlace(id: number) {
  const context = await requirePartnerDraftAccess();
  const place = await loadOwnPlace(context, id);
  const [checklist, photos] = await Promise.all([loadPlaceChecklist(id), listPlacePhotos(id, context.partner.id)]);
  return {
    place,
    photos,
    missing: partnerBlockers(checklist),
    canEdit: context.canEdit && isEditable(place.publicationStatus, Boolean(place.publishedRevision)),
    canAddPhotos: context.canEdit && place.publicationStatus !== "archived",
  };
}

async function listPlacePhotos(placeId: number, partnerId: number) {
  const rows = await getDb()
    .selectDistinct({ id: mediaAssetsTable.id, filename: mediaAssetsTable.originalFilename, status: mediaAssetsTable.approvalStatus, ownerId: partnerMediaTable.partnerId })
    .from(placeMediaTable)
    .innerJoin(mediaAssetsTable, eq(placeMediaTable.mediaAssetId, mediaAssetsTable.id))
    .leftJoin(partnerMediaTable, eq(partnerMediaTable.mediaAssetId, mediaAssetsTable.id))
    .where(and(eq(placeMediaTable.placeId, placeId), eq(mediaAssetsTable.kind, "image")))
    .orderBy(asc(mediaAssetsTable.id));
  return rows.map(({ ownerId, ...photo }) => ({ ...photo, own: ownerId === partnerId }));
}

function partnerBlockers(checklist: Checklist) {
  return checklist.blocking.filter(({ id }) => PARTNER_CHECKS.has(id));
}

export async function createPortalPlace(fields: Fields) {
  const { partner, user } = await requirePartnerEditor();
  const input = partnerPlaceInput(fields, partner.cityId, undefined);
  return getDb().transaction(async (tx) => {
    const [taken] = await tx.select({ id: placesTable.id }).from(placesTable)
      .where(and(eq(placesTable.cityId, partner.cityId), eq(placesTable.slug, input.slug))).limit(1);
    if (taken) throw new CmsContentIntegrityError("A place with this name already exists in the city. Choose a more specific name.");
    const place = await createCmsPlaceInTransaction(tx, input, user.id);
    await tx.update(placesTable).set({ partnerId: partner.id }).where(eq(placesTable.id, place.id));
    return { id: place.id };
  });
}

export async function updatePortalPlace(id: number, fields: Fields, expectedUpdatedAt: string) {
  const context = await requirePartnerEditor();
  const place = await loadOwnPlace(context, id);
  if (!isEditable(place.publicationStatus, Boolean(place.publishedRevision))) {
    throw new CmsContentIntegrityError("This place is with CITYWALK for review. You can edit it again after the review.");
  }
  const input = partnerPlaceInput(fields, context.partner.cityId, place);
  await getDb().transaction(async (tx) => {
    await lockOwnPlace(tx, id, context.partner.id);
    await updateCmsPlaceInTransaction(tx, id, input, context.user.id, expectedUpdatedAt);
    await clearEmptiedText(tx, id, input.localizations[0]!);
  });
}

async function lockOwnPlace(tx: Tx, id: number, partnerId: number) {
  const [owned] = await tx.select({ id: placesTable.id }).from(placesTable)
    .where(and(eq(placesTable.id, id), eq(placesTable.partnerId, partnerId))).for("update").limit(1);
  if (!owned) throw new CmsContentNotFoundError("Place");
}

/** The CMS save keeps optional text that is left out; an emptied field means remove it. */
async function clearEmptiedText(tx: Tx, placeId: number, text: PlaceInput["localizations"][number]) {
  await tx.update(placeLocalizationsTable)
    .set({ description: text.description ?? null, story: text.story ?? null })
    .where(and(eq(placeLocalizationsTable.placeId, placeId), eq(placeLocalizationsTable.locale, text.locale)));
}

export async function submitPortalPlace(id: number) {
  const context = await requirePartnerEditor();
  const place = await loadOwnPlace(context, id);
  if (place.publicationStatus !== "draft") throw new CmsContentIntegrityError("Only a draft can be sent for review.");
  const missing = partnerBlockers(await loadPlaceChecklist(id));
  if (missing.length > 0) {
    throw new CmsContentIntegrityError(`Before sending: ${missing.map(({ label, detail }) => `${label}. ${detail}`).join(" ")}`);
  }
  return setCmsPublicationStatus("place", id, "in_review", context.user.id);
}

export async function requireOwnAsset(partnerId: number, assetId: number): Promise<MediaAssetRow> {
  const [row] = await getDb()
    .select({ asset: mediaAssetsTable })
    .from(partnerMediaTable)
    .innerJoin(mediaAssetsTable, eq(partnerMediaTable.mediaAssetId, mediaAssetsTable.id))
    .where(and(eq(partnerMediaTable.partnerId, partnerId), eq(partnerMediaTable.mediaAssetId, assetId)))
    .limit(1);
  if (!row) throw new MediaNotFoundError();
  return row.asset;
}

/** Photos only, always into the partner's own city, never without a rights declaration. */
export async function createPortalUpload(fields: Fields) {
  const { partner, user } = await requirePartnerEditor();
  const creator = typeof fields.creator === "string" ? fields.creator.trim() : "";
  if (fields.rightsDeclared !== true) throw new MediaValidationError("Confirm that you may use and share this photo.");
  if (!creator || creator.length > 200) throw new MediaValidationError("Name the photographer or rights holder.");
  const photos = await listPhotos(partner.id);
  if (photos.filter(({ status }) => status !== "approved").length >= MAX_OPEN_UPLOADS) {
    throw new MediaValidationError("Too many photos are waiting for review. Try again after CITYWALK has checked some.");
  }
  const intent = await createUploadIntentAs(user.id, {
    cityId: partner.cityId,
    kind: "image",
    originalFilename: String(fields.originalFilename ?? ""),
    mimeType: String(fields.mimeType ?? ""),
    sizeBytes: Number(fields.sizeBytes),
    accessLevel: "public",
  });
  await getDb().insert(partnerMediaTable).values({ mediaAssetId: intent.assetId, partnerId: partner.id, cityId: partner.cityId });
  await saveMediaAssetRights(intent.assetId, {
    rightsBasis: "partner_supplied",
    creator,
    rightsHolder: partner.name,
    attributionRequired: true,
    attributionText: `© ${creator}`,
    evidenceReference: `Declared by ${partner.name} in the partner portal on ${new Date().toISOString().slice(0, 10)}`,
  }, user.id);
  return intent;
}

/** A pending photo on a place stays invisible to travelers until CITYWALK approves it. */
export async function finalizePortalUpload(assetId: number, placeId: number | undefined) {
  const context = await requirePartnerEditor();
  const asset = await requireOwnAsset(context.partner.id, assetId);
  if (placeId !== undefined) {
    const place = await loadOwnPlace(context, placeId);
    if (place.publicationStatus === "archived") throw new MediaIntegrityError("This place is archived.");
  }
  const result = await finalizeUploadAs(context.user.id, asset);
  if (placeId !== undefined && result.status === "pending_review") {
    const used = await getDb().select({ position: placeMediaTable.position, mediaAssetId: placeMediaTable.mediaAssetId })
      .from(placeMediaTable).where(and(eq(placeMediaTable.placeId, placeId), eq(placeMediaTable.purpose, "gallery")));
    if (!used.some(({ mediaAssetId }) => mediaAssetId === assetId)) {
      await attachMedia({
        entityType: "place", entityId: placeId, mediaAssetId: assetId, purpose: "gallery",
        position: Math.max(-1, ...used.map(({ position }) => position)) + 1,
      }, context.user.id, { allowPublicMutation: false });
    }
  }
  return result;
}

/** Local development storage only: the same rules as production, per request. */
export async function assertPortalAsset(assetId: number, write: boolean) {
  const { partner } = write ? await requirePartnerEditor() : await requirePartnerDraftAccess();
  await requireOwnAsset(partner.id, assetId);
}

export async function getPortalPhotoUrl(assetId: number) {
  const { partner } = await requirePartnerDraftAccess();
  const asset = await requireOwnAsset(partner.id, assetId);
  if (!asset.objectKey || asset.approvalStatus === "uploading" || asset.approvalStatus === "archived") throw new MediaNotFoundError();
  return getMediaObjectStore().getAdminPreviewUrl(asset.objectKey);
}
