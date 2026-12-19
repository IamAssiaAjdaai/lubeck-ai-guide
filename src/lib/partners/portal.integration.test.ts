// @vitest-environment node

import { randomUUID } from "node:crypto";
import { eq, inArray, like, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ userId: null as string | null }));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/lib/auth/server", () => ({
  getAuth: () => ({
    api: {
      getSession: async () => session.userId
        ? { user: { id: session.userId, email: `${session.userId}@example.test`, name: "Synthetic" } }
        : null,
    },
  }),
}));

import { staffAuditEvents, staffInvitations, staffMemberships, user } from "@/db/authSchema";
import { closeDb, getDb } from "@/db/client";
import {
  citiesTable,
  contentWorkflowEventsTable,
  mediaAssetRightsTable,
  mediaAssetsTable,
  partnerMediaTable,
  partnersTable,
  placeMediaTable,
  placesTable,
  toursTable,
} from "@/db/schema";
import { requireCityCapability, requireStaff, type AdminContext } from "@/lib/admin/authorization.server";
import {
  approveAndPublishAuthorizedContent,
  getAuthorizedPlace,
  listAuthorizedPlaces,
  listAuthorizedTours,
  changeAuthorizedPublicationStatus,
} from "@/lib/admin/content/service.server";
import {
  acceptStaffInvitation,
  changeStaffRole,
  changeStaffScope,
  createStaffInvitation,
  listStaff,
  revokeStaffAccess,
} from "@/lib/admin/staff/service.server";
import { setMediaLifecycle } from "@/lib/media/repository.server";
import { createAuthorizedUploadIntent, listAuthorizedMediaAssets } from "@/lib/media/service.server";
import { setMediaObjectStoreForTesting } from "@/lib/media/storage/storage.server";
import type { MediaObjectStore } from "@/lib/media/storage/types";
import {
  createPortalPlace,
  createPortalUpload,
  finalizePortalUpload,
  getPortalOverview,
  getPortalPhotoUrl,
  getPortalPlace,
  savePortalProfile,
  submitPortalPlace,
  submitPortalProfile,
  updatePortalPlace,
} from "@/lib/partners/portal.server";
import { countListenEvent } from "@/lib/listen/partnerStop.server";
import { getAuthorizedPartnerReport, getPortalReport } from "@/lib/partners/report.server";
import { createPartner, publishPartner, setPartnershipEnded } from "@/lib/partners/repository.server";
import { getAuthorizedPartner, publishAuthorizedPartner } from "@/lib/partners/service.server";
import { validatePartnerInput } from "@/lib/partners/validation";

const PREFIX = "portal-it-";
const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46]);
const store: MediaObjectStore = {
  providerId: "test",
  createUploadUrl: async ({ objectKey }) => `https://upload.example/${objectKey}`,
  writeObject: async () => undefined,
  headObject: async () => ({ sizeBytes: 1000, contentType: "image/jpeg" }),
  readObjectRange: async () => jpeg,
  readObject: async () => undefined,
  deleteObject: async () => undefined,
  getAdminPreviewUrl: async (objectKey) => `https://private.example/${objectKey}`,
};
const credentials = { hashPassword: async () => "synthetic-hash", generateId: () => randomUUID() };

const photo = { originalFilename: "front.jpg", mimeType: "image/jpeg", sizeBytes: 1000, creator: "Alex Photo", rightsDeclared: true };
const place = (overrides: Record<string, unknown> = {}) => ({
  locale: "en", name: "Portal IT Museum", category: "see", environment: "indoor", pricing: "paid", durationMinutes: "45",
  coordinates: "53.8662, 10.6797", shortDescription: "A small museum about the history of the harbour.",
  description: "x".repeat(160), ...overrides,
});

// Needs a disposable database with the canonical Lübeck import.
describe.runIf(process.env.CMS_DB_INTEGRATION === "1")("partner portal PostgreSQL integration (#488)", () => {
  let cityId: number;
  let mine: number;
  let other: number;
  let admin: AdminContext;
  const ids = { admin: `${PREFIX}admin`, editor: "", viewer: "", otherEditor: "" };
  const as = (id: string) => { session.userId = id; };
  const code = async (task: Promise<unknown>) => {
    try { await task; } catch (error) {
      const failed = error as { status?: number; name: string };
      return failed.status ?? failed.name;
    }
    return "allowed";
  };
  const invite = async (role: string, partnerId: number) => {
    const email = `${PREFIX}${randomUUID()}@example.test`;
    const { token } = await createStaffInvitation(admin, { email, role, cityIds: [], partnerId });
    return (await acceptStaffInvitation({ token, name: "Synthetic partner", password: "synthetic-password-123" }, { credentials })).userId;
  };
  const cleanup = async () => {
    const db = getDb();
    const partners = sql`(select id from partners where slug like ${`${PREFIX}%`})`;
    await db.delete(placesTable).where(sql`${placesTable.partnerId} in ${partners} and ${placesTable.slug} like 'portal-it%'`);
    await db.update(placesTable).set({ partnerId: null, updatedAt: sql`updated_at` }).where(sql`${placesTable.partnerId} in ${partners}`);
    await db.update(toursTable).set({ partnerId: null, updatedAt: sql`updated_at` }).where(sql`${toursTable.partnerId} in ${partners}`);
    const assets = await db.select({ id: partnerMediaTable.mediaAssetId }).from(partnerMediaTable).where(sql`${partnerMediaTable.partnerId} in ${partners}`);
    await db.update(partnersTable).set({ logoMediaAssetId: null }).where(like(partnersTable.slug, `${PREFIX}%`));
    if (assets.length) await db.delete(mediaAssetsTable).where(inArray(mediaAssetsTable.id, assets.map(({ id }) => id)));
    const people = sql`(select id from "user" where email like ${`${PREFIX}%`})`;
    await db.delete(staffAuditEvents).where(sql`${staffAuditEvents.actorUserId} in ${people} or ${staffAuditEvents.targetUserId} in ${people}`);
    await db.delete(contentWorkflowEventsTable).where(sql`${contentWorkflowEventsTable.actorUserId} in ${people}`);
    await db.delete(staffInvitations).where(like(staffInvitations.email, `${PREFIX}%`));
    await db.delete(staffMemberships).where(sql`${staffMemberships.userId} in ${people}`);
    await db.delete(user).where(like(user.email, `${PREFIX}%`));
    await db.delete(partnersTable).where(like(partnersTable.slug, `${PREFIX}%`));
  };

  beforeAll(async () => {
    await cleanup();
    setMediaObjectStoreForTesting(store);
    const db = getDb();
    const [city] = await db.select({ id: citiesTable.id }).from(citiesTable).where(eq(citiesTable.slug, "lubeck"));
    cityId = city!.id;
    await db.insert(user).values({ id: ids.admin, name: "Admin", email: `${PREFIX}admin@example.test`, emailVerified: true });
    const [membership] = await db.insert(staffMemberships)
      .values({ userId: ids.admin, role: "super_admin", active: true, globalAccess: true }).returning();
    admin = {
      user: { id: ids.admin, email: `${PREFIX}admin@example.test`, name: "Admin" },
      staff: { membershipId: membership!.id, userId: ids.admin, role: "super_admin", active: true, globalAccess: true, cityIds: [] },
    };
    const make = (slug: string) => createPartner(validatePartnerInput({ cityId, slug: `${PREFIX}${slug}`, type: "museum", name: slug }), ids.admin);
    mine = (await make("mine")).id;
    other = (await make("other")).id;
    ids.editor = await invite("partner_editor", mine);
    ids.viewer = await invite("partner_viewer", mine);
    ids.otherEditor = await invite("partner_editor", other);
  });
  beforeEach(() => as(ids.editor));
  afterAll(async () => {
    setMediaObjectStoreForTesting(undefined);
    await cleanup();
    await closeDb();
  });

  it("refuses every Admin entry to partner accounts", async () => {
    for (const id of [ids.editor, ids.viewer]) {
      as(id);
      expect(await code(requireStaff())).toBe(403);
      expect(await code(requireCityCapability(cityId, "places:view"))).toBe(403);
      expect(await code(listAuthorizedPlaces())).toBe(403);
      expect(await code(listAuthorizedTours())).toBe(403);
      expect(await code(listAuthorizedMediaAssets())).toBe(403);
      expect(await code(getAuthorizedPartner(mine))).toBe(403);
      expect(await code(createAuthorizedUploadIntent({ cityId, kind: "image", originalFilename: "a.jpg", mimeType: "image/jpeg", sizeBytes: 10 }))).toBe(403);
    }
    as("");
    expect(await code(getPortalOverview())).toBe(401);
    as(ids.admin);
    expect(await code(getPortalOverview())).toBe(403);
  });

  it("ignores identity fields and waits for a review before anything is public", async () => {
    const before = await getPortalOverview();
    await savePortalProfile(
      { name: "My Museum", phone: "+49 451 1", cityId: 999_999, slug: "stolen", type: "hotel", publicationStatus: "published", id: other },
      before.partner.updatedAt.toISOString(),
    );
    await submitPortalProfile();
    const waiting = await getPortalOverview();
    expect(waiting.partner).toMatchObject({
      id: mine, cityId, slug: `${PREFIX}mine`, type: "museum", name: "My Museum", publicationStatus: "in_review", publishedProfile: null,
    });
    expect(waiting.live).toBeUndefined();
    expect(await code(publishAuthorizedPartner(mine, waiting.partner.updatedAt.toISOString()))).toBe(403);

    as(ids.admin);
    await publishAuthorizedPartner(mine, waiting.partner.updatedAt.toISOString());
    as(ids.editor);
    expect((await getPortalOverview()).live?.name).toBe("My Museum");
    const [untouched] = await getDb().select().from(partnersTable).where(eq(partnersTable.id, other));
    expect(untouched!.name).toBe("other");
  });

  it("keeps places inside the partner, from draft to review to a later edit", async () => {
    const { id } = await createPortalPlace(place({
      publicationStatus: "published", mustSee: "on", tagSlugs: "hidden-gem", cityId: 999_999, partnerId: other, slug: "stolen",
    }));
    const created = await getPortalPlace(id);
    expect(created.place).toMatchObject({ partnerId: mine, cityId, slug: "portal-it-museum", publicationStatus: "draft", mustSee: false, tags: [] });
    expect(created.missing).toEqual([]);
    expect(await code(createPortalPlace(place()))).toBe("CmsContentIntegrityError");

    // Another partner and the city's own content look like they do not exist.
    as(ids.otherEditor);
    const version = created.place.updatedAt.toISOString();
    expect(await code(getPortalPlace(id))).toBe("CmsContentNotFoundError");
    expect(await code(updatePortalPlace(id, place({ name: "Taken over" }), version))).toBe("CmsContentNotFoundError");
    expect(await code(submitPortalPlace(id))).toBe("CmsContentNotFoundError");
    as(ids.editor);
    const [cityPlace] = await getDb().select().from(placesTable).where(eq(placesTable.slug, "holstentor"));
    expect(await code(getPortalPlace(cityPlace!.id))).toBe("CmsContentNotFoundError");
    expect(await code(updatePortalPlace(cityPlace!.id, place(), cityPlace!.updatedAt.toISOString()))).toBe("CmsContentNotFoundError");

    // Emptying an optional text removes it, and blocks the submission.
    await updatePortalPlace(id, place({ description: "" }), version);
    const emptied = await getPortalPlace(id);
    expect(emptied.place.localizations[0]!.description).toBeNull();
    expect(await code(submitPortalPlace(id))).toBe("CmsContentIntegrityError");
    await updatePortalPlace(id, place(), emptied.place.updatedAt.toISOString());
    await submitPortalPlace(id);
    const submitted = await getPortalPlace(id);
    expect(submitted).toMatchObject({ canEdit: false, place: { publicationStatus: "in_review" } });
    expect(await code(updatePortalPlace(id, place({ name: "Sneaky" }), submitted.place.updatedAt.toISOString()))).toBe("CmsContentIntegrityError");
    expect(await code(changeAuthorizedPublicationStatus("place", id, "published"))).toBe(403);
    expect(await code(approveAndPublishAuthorizedContent("place", id))).toBe(403);

    // CITYWALK still has to complete photo, rights and source before it goes live.
    as(ids.admin);
    await expect(approveAndPublishAuthorizedContent("place", id)).rejects.toThrow("publishing checklist");
    await expect(changeAuthorizedPublicationStatus("place", id, "approved")).rejects.toThrow("publishing checklist");
    expect((await getAuthorizedPlace(id)).publicationStatus).toBe("in_review");
  });

  it("stores photos with a rights declaration and only for the owner", async () => {
    expect(await code(createPortalUpload({ ...photo, rightsDeclared: false }))).toBe("MediaValidationError");
    expect(await code(createPortalUpload({ ...photo, creator: " " }))).toBe("MediaValidationError");
    expect(await code(createPortalUpload({ ...photo, originalFilename: "a.mp3", mimeType: "audio/mpeg" }))).not.toBe("allowed");
    const { assetId } = await createPortalUpload({ ...photo, cityId: 999_999, kind: "audio", accessLevel: "premium" });
    const [asset] = await getDb().select().from(mediaAssetsTable).where(eq(mediaAssetsTable.id, assetId));
    expect(asset).toMatchObject({ cityId, kind: "image", accessLevel: "public", approvalStatus: "uploading" });
    const [rights] = await getDb().select().from(mediaAssetRightsTable).where(eq(mediaAssetRightsTable.mediaAssetId, assetId));
    expect(rights).toMatchObject({ rightsBasis: "partner_supplied", creator: "Alex Photo", attributionText: "© Alex Photo", verifiedAt: null });

    const [target] = await getDb().select().from(placesTable).where(eq(placesTable.slug, "portal-it-museum"));
    as(ids.otherEditor);
    expect(await code(finalizePortalUpload(assetId, undefined))).toBe("MediaNotFoundError");
    expect(await code(getPortalPhotoUrl(assetId))).toBe("MediaNotFoundError");
    const foreign = await createPortalUpload(photo);
    expect(await code(finalizePortalUpload(foreign.assetId, target!.id))).toBe("CmsContentNotFoundError");

    as(ids.editor);
    expect(await finalizePortalUpload(assetId, target!.id)).toMatchObject({ status: "pending_review" });
    const second = await createPortalUpload(photo);
    await finalizePortalUpload(second.assetId, target!.id);
    const attached = await getDb().select().from(placeMediaTable).where(eq(placeMediaTable.placeId, target!.id));
    expect(attached.map(({ mediaAssetId, position }) => [mediaAssetId, position]).sort()).toEqual([[assetId, 0], [second.assetId, 1]].sort());
    expect(await getPortalPhotoUrl(assetId)).toContain("https://private.example/media/");

    // A logo must be the partner's own approved photo.
    const { partner } = await getPortalOverview();
    const version = partner.updatedAt.toISOString();
    expect(await code(savePortalProfile({ name: "My Museum", logoMediaAssetId: String(foreign.assetId) }, version))).toBe("MediaNotFoundError");
    expect(await code(savePortalProfile({ name: "My Museum", logoMediaAssetId: String(assetId) }, version))).not.toBe("allowed");
    await setMediaLifecycle(assetId, "approved", ids.admin);
    await savePortalProfile({ name: "My Museum", logoMediaAssetId: String(assetId) }, version);
  });

  it("lets a viewer read published content only", async () => {
    as(ids.viewer);
    const overview = await getPortalOverview();
    expect(overview).toMatchObject({ canEdit: false, places: [], photos: [], live: { name: "My Museum" } });
    const [target] = await getDb().select().from(placesTable).where(eq(placesTable.slug, "portal-it-museum"));
    const now = overview.partner.updatedAt.toISOString();
    for (const task of [
      () => getPortalPlace(target!.id), () => savePortalProfile({ name: "X" }, now), () => submitPortalProfile(),
      () => createPortalPlace(place({ name: "Viewer place" })), () => updatePortalPlace(target!.id, place(), now),
      () => submitPortalPlace(target!.id), () => createPortalUpload(photo), () => finalizePortalUpload(1, undefined), () => getPortalPhotoUrl(1),
    ]) expect(await code(task())).toBe(403);
  });

  it("shows each partner the monthly totals of its own stops only (#495)", async () => {
    const [stop] = await getDb().select().from(placesTable).where(eq(placesTable.slug, "holstentor"));
    const december = new Date("2026-12-10T00:00:00Z");
    for (const event of ["scan", "scan", "play", "complete"] as const) await countListenEvent({ partnerId: mine, placeId: stop!.id }, event, "de", december);
    await countListenEvent({ partnerId: mine, placeId: stop!.id }, "play", "en", new Date("2026-11-30T23:59:59Z"));
    await countListenEvent({ partnerId: other, placeId: stop!.id }, "play", "de", december);
    const total = async () => (await getPortalReport("2026-12")).report.total;

    for (const id of [ids.editor, ids.viewer]) {
      as(id);
      const { report } = await getPortalReport("2026-12");
      expect(report.rows).toEqual([expect.objectContaining({ placeId: stop!.id, name: "Holstentor", locale: "de", scans: 2, plays: 1, completed: 1 })]);
      expect(report.months).toContain("2026-11");
      expect(await code(getAuthorizedPartnerReport(mine, "2026-12"))).toBe(403);
    }
    as(ids.otherEditor);
    expect(await total()).toEqual({ scans: 0, plays: 1, completed: 0 });
    as("");
    expect(await code(getPortalReport("2026-12"))).toBe(401);
    as(ids.admin);
    expect((await getAuthorizedPartnerReport(mine, "2026-11")).report.total).toEqual({ scans: 0, plays: 1, completed: 0 });
    expect(await code(getAuthorizedPartnerReport(999_999_999, "2026-11"))).toBe("CmsContentNotFoundError");
  });

  it("makes an ended partnership read-only and a revoked account powerless", async () => {
    await setPartnershipEnded(mine, true, ids.admin);
    const ended = await getPortalOverview();
    expect(ended).toMatchObject({ canEdit: false, live: undefined });
    expect(await code(savePortalProfile({ name: "X" }, ended.partner.updatedAt.toISOString()))).toBe(403);
    expect(await code(createPortalUpload(photo))).toBe(403);
    await setPartnershipEnded(mine, false, ids.admin);

    const { staff } = await listStaff(admin);
    const member = staff.find(({ userId }) => userId === ids.editor)!;
    expect(member).toMatchObject({ role: "partner_editor", partnerName: expect.any(String), cityIds: [cityId] });
    await expect(changeStaffRole(admin, member.membershipId, "content_editor")).rejects.toMatchObject({ code: "FORBIDDEN_TARGET" });
    await expect(changeStaffScope(admin, member.membershipId, [cityId])).rejects.toMatchObject({ code: "FORBIDDEN_TARGET" });
    await changeStaffRole(admin, member.membershipId, "partner_viewer");
    expect(await code(createPortalUpload(photo))).toBe(403);
    await revokeStaffAccess(admin, member.membershipId);
    expect(await code(getPortalOverview())).toBe(403);
  });

  it("binds a partner invitation to one partner the inviter manages", async () => {
    const input = { email: `${PREFIX}new@example.test`, role: "partner_editor", cityIds: [] };
    await expect(createStaffInvitation(admin, input)).rejects.toMatchObject({ code: "INVALID_INPUT" });
    const elsewhere = { ...admin, staff: { ...admin.staff, role: "admin", globalAccess: false, cityIds: [999_999] } };
    await expect(createStaffInvitation(elsewhere, { ...input, partnerId: mine })).rejects.toMatchObject({ code: "FORBIDDEN_SCOPE" });
    const editor = { ...admin, staff: { ...admin.staff, role: "partner_editor", globalAccess: false, cityIds: [] } };
    await expect(createStaffInvitation(editor, { ...input, partnerId: mine })).rejects.toMatchObject({ code: "FORBIDDEN_TARGET" });
    // The database itself refuses a partner role without a partner, and the reverse.
    const [, reader] = [ids.admin, ids.viewer];
    await expect(getDb().update(staffMemberships).set({ partnerId: null }).where(eq(staffMemberships.userId, reader))).rejects.toThrow();
    await expect(getDb().update(staffMemberships).set({ partnerId: mine }).where(eq(staffMemberships.userId, ids.admin))).rejects.toThrow();
  });

  it("publishes through the reviewer exactly the version that was reviewed", async () => {
    as(ids.otherEditor);
    const { partner } = await getPortalOverview();
    await submitPortalProfile();
    const reviewed = (await getPortalOverview()).partner.updatedAt.toISOString();
    await savePortalProfile({ name: "Changed while waiting" }, reviewed);
    await submitPortalProfile();
    await expect(publishPartner(partner.id, ids.admin, reviewed)).rejects.toThrow();
  });
});
