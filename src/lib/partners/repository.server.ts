import "server-only";

import { and, asc, eq, isNull, or, sql } from "drizzle-orm";

import { getDb } from "@/db/client";
import {
  citiesTable,
  contentWorkflowEventsTable,
  mediaAssetsTable,
  partnersTable,
  placesTable,
  toursTable,
  type PartnerRow,
} from "@/db/schema";
import {
  CmsContentConflictError,
  CmsContentIntegrityError,
  CmsContentNotFoundError,
  sameVersion,
} from "@/lib/admin/content/repository.server";
import type { PublicationStatus } from "@/lib/admin/content/validation";
import type { PartnerPublishedProfile } from "@/lib/partners/types";
import type { PartnerInput } from "@/lib/partners/validation";

type Tx = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];
export type PartnerContentKind = "place" | "tour";

export async function listPartners() {
  const rows = await getDb()
    .select({ partner: partnersTable, citySlug: citiesTable.slug, cityName: citiesTable.name })
    .from(partnersTable)
    .innerJoin(citiesTable, eq(partnersTable.cityId, citiesTable.id))
    .orderBy(asc(partnersTable.name), asc(partnersTable.id));
  return rows.map(({ partner, ...city }) => ({ ...partner, ...city }));
}

export async function getPartner(id: number): Promise<PartnerRow | undefined> {
  const [partner] = await getDb().select().from(partnersTable).where(eq(partnersTable.id, id)).limit(1);
  return partner;
}

export async function createPartner(input: PartnerInput, actorId: string) {
  return getDb().transaction(async (tx) => {
    await assertSlugAvailable(tx, input.slug);
    await assertLogo(tx, input.logoMediaAssetId, input.cityId);
    const [partner] = await tx
      .insert(partnersTable)
      .values({ ...input, createdByUserId: actorId, updatedByUserId: actorId })
      .returning();
    return partner!;
  });
}

/** Saves the draft. The approved version stays public until the next approval. */
export async function updatePartner(id: number, input: PartnerInput, actorId: string, expectedUpdatedAt: string) {
  return getDb().transaction(async (tx) => {
    const current = await lockPartner(tx, id);
    if (input.cityId !== current.cityId) throw new CmsContentIntegrityError("A partner cannot move to another city.");
    if (input.slug !== current.slug) {
      if (current.publishedProfile) throw new CmsContentIntegrityError("The slug is fixed once a partner has been published.");
      await assertSlugAvailable(tx, input.slug);
    }
    await assertLogo(tx, input.logoMediaAssetId, input.cityId);
    const now = new Date();
    const [partner] = await tx
      .update(partnersTable)
      .set({ ...input, publicationStatus: "draft", updatedByUserId: actorId, updatedAt: now })
      .where(and(eq(partnersTable.id, id), sameVersion(partnersTable.updatedAt, expectedUpdatedAt)))
      .returning();
    if (!partner) throw new CmsContentConflictError();
    // Any edit needs a fresh review, also while the partner was waiting for one.
    if (current.publicationStatus !== "draft") {
      await recordEvent(tx, id, "returned_to_draft", current.publicationStatus, "draft", actorId, now);
    }
    return partner;
  });
}

export async function submitPartner(id: number, actorId: string) {
  return transition(id, "draft", "in_review", "submitted_for_review", actorId);
}

export async function returnPartnerToDraft(id: number, actorId: string) {
  return transition(id, "in_review", "draft", "returned_to_draft", actorId);
}

/**
 * Approves exactly the version the reviewer opened and copies it to the public
 * profile. A change saved meanwhile raises a conflict instead of slipping through.
 */
export async function publishPartner(id: number, actorId: string, expectedUpdatedAt: string) {
  return getDb().transaction(async (tx) => {
    const current = await lockPartner(tx, id);
    if (current.publicationStatus !== "in_review") {
      throw new CmsContentIntegrityError("Only a partner waiting for review can be published.");
    }
    await assertLogo(tx, current.logoMediaAssetId, current.cityId);
    const profile: PartnerPublishedProfile = {
      type: current.type,
      name: current.name,
      ...(current.logoMediaAssetId ? { logoMediaAssetId: current.logoMediaAssetId } : {}),
      ...(current.contact ? { contact: current.contact } : {}),
    };
    const now = new Date();
    const [partner] = await tx
      .update(partnersTable)
      .set({ publicationStatus: "published", publishedProfile: profile, publishedAt: now, updatedByUserId: actorId, updatedAt: now })
      .where(and(eq(partnersTable.id, id), sameVersion(partnersTable.updatedAt, expectedUpdatedAt)))
      .returning();
    if (!partner) throw new CmsContentConflictError();
    await recordEvent(tx, id, "approved", "in_review", "approved", actorId, now);
    await recordEvent(tx, id, "published", "approved", "published", actorId, now);
    return partner;
  });
}

/** Ends or resumes the partnership. Attached places and walks are not touched. */
export async function setPartnershipEnded(id: number, ended: boolean, actorId: string) {
  return getDb().transaction(async (tx) => {
    const current = await lockPartner(tx, id);
    if (Boolean(current.endedAt) === ended) return current;
    const now = new Date();
    const [partner] = await tx
      .update(partnersTable)
      .set({ endedAt: ended ? now : null, updatedByUserId: actorId, updatedAt: now })
      .where(eq(partnersTable.id, id))
      .returning();
    const status = current.publicationStatus;
    await recordEvent(tx, id, ended ? "partnership_ended" : "partnership_resumed", status, status, actorId, now);
    return partner!;
  });
}

export async function attachPartnerContent(id: number, kind: PartnerContentKind, contentId: number, actorId: string) {
  await getDb().transaction(async (tx) => {
    const partner = await lockPartner(tx, id);
    if (partner.endedAt) throw new CmsContentIntegrityError("This partnership has ended. Resume it before adding content.");
    const table = kind === "place" ? placesTable : toursTable;
    const [updated] = await tx
      .update(table)
      // Ownership is not an editorial change: keep the version open editors hold.
      .set({ partnerId: id, updatedAt: sql`${table.updatedAt}` })
      .where(and(eq(table.id, contentId), eq(table.cityId, partner.cityId), isNull(table.partnerId)))
      .returning({ id: table.id });
    if (!updated) throw new CmsContentIntegrityError("Choose content from this city that does not belong to a partner yet.");
    await recordEvent(tx, id, `attached_${kind}:${contentId}`, partner.publicationStatus, partner.publicationStatus, actorId, new Date());
  });
}

export async function detachPartnerContent(id: number, kind: PartnerContentKind, contentId: number, actorId: string) {
  await getDb().transaction(async (tx) => {
    const partner = await lockPartner(tx, id);
    const table = kind === "place" ? placesTable : toursTable;
    const [updated] = await tx
      .update(table)
      .set({ partnerId: null, updatedAt: sql`${table.updatedAt}` })
      .where(and(eq(table.id, contentId), eq(table.partnerId, id)))
      .returning({ id: table.id });
    if (!updated) throw new CmsContentNotFoundError("Partner content");
    await recordEvent(tx, id, `detached_${kind}:${contentId}`, partner.publicationStatus, partner.publicationStatus, actorId, new Date());
  });
}

/** Approved public images of the city, plus the logo already in use. */
export async function listPartnerLogoOptions(cityId: number, currentId: number | null) {
  return getDb()
    .select({ id: mediaAssetsTable.id, filename: mediaAssetsTable.originalFilename })
    .from(mediaAssetsTable)
    .where(and(
      eq(mediaAssetsTable.cityId, cityId),
      or(usableLogo(), currentId ? eq(mediaAssetsTable.id, currentId) : undefined),
    ))
    .orderBy(asc(mediaAssetsTable.originalFilename), asc(mediaAssetsTable.id));
}

function usableLogo() {
  return and(
    eq(mediaAssetsTable.kind, "image"),
    eq(mediaAssetsTable.sourceType, "upload"),
    eq(mediaAssetsTable.approvalStatus, "approved"),
    eq(mediaAssetsTable.accessLevel, "public"),
    isNull(mediaAssetsTable.archivedAt),
  );
}

async function assertLogo(tx: Tx, assetId: number | null, cityId: number) {
  if (!assetId) return;
  // The lock keeps the image from being archived until this write commits.
  const [asset] = await tx
    .select({ id: mediaAssetsTable.id })
    .from(mediaAssetsTable)
    .where(and(eq(mediaAssetsTable.id, assetId), eq(mediaAssetsTable.cityId, cityId), usableLogo()))
    .for("share")
    .limit(1);
  if (!asset) throw new CmsContentIntegrityError("Choose an approved public image from this city as the logo.");
}

async function assertSlugAvailable(tx: Tx, slug: string) {
  const [taken] = await tx.select({ id: partnersTable.id }).from(partnersTable).where(eq(partnersTable.slug, slug)).limit(1);
  if (taken) throw new CmsContentIntegrityError("Another partner already uses this slug.");
}

async function lockPartner(tx: Tx, id: number) {
  const [partner] = await tx.select().from(partnersTable).where(eq(partnersTable.id, id)).for("update").limit(1);
  if (!partner) throw new CmsContentNotFoundError("Partner");
  return partner;
}

async function transition(id: number, from: PublicationStatus, to: PublicationStatus, action: string, actorId: string) {
  return getDb().transaction(async (tx) => {
    const current = await lockPartner(tx, id);
    if (current.publicationStatus !== from) {
      throw new CmsContentIntegrityError(`Cannot transition ${current.publicationStatus} to ${to}.`);
    }
    const now = new Date();
    const [partner] = await tx
      .update(partnersTable)
      .set({ publicationStatus: to, updatedByUserId: actorId, updatedAt: now })
      .where(eq(partnersTable.id, id))
      .returning();
    await recordEvent(tx, id, action, from, to, actorId, now);
    return partner!;
  });
}

async function recordEvent(
  tx: Tx, entityId: number, action: string, fromStatus: PublicationStatus, toStatus: PublicationStatus, actorUserId: string, createdAt: Date,
) {
  await tx.insert(contentWorkflowEventsTable).values({ entityType: "partner", entityId, action, fromStatus, toStatus, actorUserId, createdAt });
}
