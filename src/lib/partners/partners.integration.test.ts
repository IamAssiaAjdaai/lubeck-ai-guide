// @vitest-environment node

import { and, eq, like, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { GET as listenPage } from "@/app/listen/[citySlug]/[placeSlug]/route";
import { closeDb, getDb } from "@/db/client";
import {
  citiesTable,
  contentWorkflowEventsTable,
  mediaAssetRightsTable,
  mediaAssetsTable,
  partnerListenCountsTable,
  partnersTable,
  placeMediaTable,
  placesTable,
  tourStopsTable,
  toursTable,
} from "@/db/schema";
import {
  getPublicCitySnapshot,
  toLocalizedPublicCitySummaryResponse,
  toLocalizedPublicPlaceResponse,
} from "@/lib/content/publicRepository.server";
import { getPremiumPlaceAudio } from "@/lib/commerce/premiumMedia.server";
import { countListenEvent, findPartnerStop } from "@/lib/listen/partnerStop.server";
import { getPublicMediaDeliveryAsset } from "@/lib/media/publicMedia.server";
import { listMediaUsages, setMediaLifecycle } from "@/lib/media/repository.server";
import {
  attachPartnerContent,
  createPartner,
  detachPartnerContent,
  publishPartner,
  returnPartnerToDraft,
  setPartnershipEnded,
  submitPartner,
  updatePartner,
} from "@/lib/partners/repository.server";
import { createCmsTour, getCmsTour, updateCmsTour } from "@/lib/admin/content/repository.server";
import { loadPartnerQrCodes } from "@/lib/partners/qrCodes.server";
import { validatePartnerInput } from "@/lib/partners/validation";

const actor = "partner-integration-actor";
const placeSlug = "holstentor";
const logoKeys = ["11111111-4870-4487-8487-000000000001", "11111111-4870-4487-8487-000000000002"];

// Needs a disposable database with the canonical Lübeck import.
describe.runIf(process.env.CMS_DB_INTEGRATION === "1")("partner PostgreSQL integration (#487)", () => {
  let cityId: number;
  let otherCityId: number;
  let placeId: number;
  let tourId: number;
  let logoIds: number[];

  const input = (overrides: Record<string, unknown> = {}) => validatePartnerInput({
    cityId, slug: "partner-it-museum", type: "museum", name: "Partner Museum", logoMediaAssetId: logoIds[0],
    phone: "+49 451 1", website: "https://museum.example", openingHours: "Tue-Sun 10:00-17:00", ...overrides,
  });
  const read = async () => {
    const snapshot = await getPublicCitySnapshot("lubeck", "database");
    const summary = toLocalizedPublicCitySummaryResponse(snapshot, "en");
    return {
      places: summary.places.length,
      tours: summary.tours.length,
      card: summary.places.find(({ slug }) => slug === placeSlug)!,
      tour: summary.tours[0]!,
      detail: toLocalizedPublicPlaceResponse(snapshot, placeSlug, "en").place,
    };
  };
  const cleanup = async () => {
    const db = getDb();
    const owned = sql`${placesTable.partnerId} in (select id from partners where slug like 'partner-it-%')`;
    await db.update(placesTable).set({ partnerId: null, updatedAt: sql`updated_at` }).where(owned);
    await db.update(toursTable).set({ partnerId: null, updatedAt: sql`updated_at` })
      .where(sql`${toursTable.partnerId} in (select id from partners where slug like 'partner-it-%')`);
    await db.delete(partnersTable).where(like(partnersTable.slug, "partner-it-%"));
    await db.delete(mediaAssetsTable).where(like(mediaAssetsTable.objectKey, "partner-it/%"));
    await db.delete(contentWorkflowEventsTable).where(eq(contentWorkflowEventsTable.actorUserId, actor));
    await db.delete(citiesTable).where(eq(citiesTable.slug, "partner-it-city"));
  };

  beforeAll(async () => {
    await cleanup();
    const db = getDb();
    const [place] = await db.select({ id: placesTable.id, cityId: placesTable.cityId }).from(placesTable)
      .innerJoin(citiesTable, eq(placesTable.cityId, citiesTable.id))
      .where(and(eq(citiesTable.slug, "lubeck"), eq(placesTable.slug, placeSlug)));
    placeId = place!.id;
    cityId = place!.cityId;
    const [tour] = await db.select({ id: toursTable.id }).from(toursTable).where(eq(toursTable.cityId, cityId));
    tourId = tour!.id;
    const [other] = await db.insert(citiesTable).values({ slug: "partner-it-city", name: "Elsewhere" }).returning();
    otherCityId = other!.id;
    const assets = await db.insert(mediaAssetsTable).values(logoKeys.map((assetKey, index) => ({
      assetKey, cityId, kind: "image" as const, sourceType: "upload" as const, objectKey: `partner-it/${index}.png`,
      originalFilename: `logo-${index}.png`, mimeType: "image/png", sizeBytes: 100, width: 200, height: 80,
      approvalStatus: "approved" as const, accessLevel: "public" as const, storageProvider: "r2",
    }))).returning();
    logoIds = assets.map(({ id }) => id);
    await db.insert(mediaAssetRightsTable).values(logoIds.map((mediaAssetId) => ({
      mediaAssetId, rightsBasis: "owned" as const, rightsHolder: "Partner Museum", evidenceReference: "contract",
      verifiedAt: new Date("2026-01-01"), verifiedByUserId: actor,
    })));
  });
  afterAll(async () => {
    await cleanup();
    await closeDb();
  });

  it("shows only approved branding, and ending the partnership keeps the content", async () => {
    const before = await read();
    const [placeBefore] = await getDb().select().from(placesTable).where(eq(placesTable.id, placeId));
    let partner = await createPartner(input(), actor);
    await attachPartnerContent(partner.id, "place", placeId, actor);
    await attachPartnerContent(partner.id, "tour", tourId, actor);

    // Ownership is not an edit: the place stays published at the same version.
    const [placeAfter] = await getDb().select().from(placesTable).where(eq(placesTable.id, placeId));
    expect(placeAfter).toEqual({ ...placeBefore, partnerId: partner.id });

    // Draft and waiting for review: nothing is public, not even the logo file.
    expect((await read()).card.partner).toBeUndefined();
    await expect(publishPartner(partner.id, actor, partner.updatedAt.toISOString())).rejects.toThrow("waiting for review");
    partner = await submitPartner(partner.id, actor);
    expect((await read()).card.partner).toBeUndefined();
    expect(await getPublicMediaDeliveryAsset(logoKeys[0]!)).toBeUndefined();

    partner = await publishPartner(partner.id, actor, partner.updatedAt.toISOString());
    const live = await read();
    expect(live.card.partner).toEqual({
      slug: "partner-it-museum", type: "museum", name: "Partner Museum",
      logo: { url: expect.stringContaining(logoKeys[0]!), width: 200, height: 80 },
      contact: expect.objectContaining({ phone: "+49 451 1", website: "https://museum.example" }),
    });
    expect(live.detail.partner).toEqual(live.card.partner);
    expect(live.tour.partner).toEqual(live.card.partner);
    expect(await getPublicMediaDeliveryAsset(logoKeys[0]!)).toBeDefined();

    // An edit, including contact or logo, waits for review; the old version stays.
    const approvedVersion = partner.updatedAt.toISOString();
    partner = await updatePartner(partner.id, input({ name: "New name", phone: "+49 451 2", logoMediaAssetId: logoIds[1] }), actor, approvedVersion);
    expect(partner.publicationStatus).toBe("draft");
    expect((await read()).card.partner).toEqual(live.card.partner);
    expect(await getPublicMediaDeliveryAsset(logoKeys[1]!)).toBeUndefined();
    await expect(updatePartner(partner.id, input({ name: "Stale" }), actor, approvedVersion)).rejects.toThrow();

    // Neither the live logo nor the proposed one can be archived meanwhile.
    for (const logoId of logoIds) {
      await expect(setMediaLifecycle(logoId, "archived", actor)).rejects.toThrow("Detach");
      expect(await listMediaUsages(logoId)).toMatchObject([{ entityType: "partner", entitySlug: "partner-it-museum" }]);
    }

    // A reviewer cannot publish a version that changed after they opened it.
    const opened = await submitPartner(partner.id, actor);
    await returnPartnerToDraft(partner.id, actor);
    partner = await submitPartner(partner.id, actor);
    await expect(publishPartner(partner.id, actor, opened.updatedAt.toISOString())).rejects.toThrow();
    partner = await publishPartner(partner.id, actor, partner.updatedAt.toISOString());
    expect((await read()).card.partner).toMatchObject({ name: "New name", contact: { phone: "+49 451 2" } });

    // Ended: branding and logo go, places and walks stay exactly as they were.
    await setPartnershipEnded(partner.id, true, actor);
    const ended = await read();
    expect(ended).toEqual(before);
    expect(await getPublicMediaDeliveryAsset(logoKeys[1]!)).toBeUndefined();
    await expect(attachPartnerContent(partner.id, "place", placeId, actor)).rejects.toThrow("ended");
    await setPartnershipEnded(partner.id, false, actor);
    expect((await read()).card.partner).toMatchObject({ name: "New name" });

    await detachPartnerContent(partner.id, "place", placeId, actor);
    expect((await read()).card.partner).toBeUndefined();
    expect((await read()).tour.partner).toBeDefined();
  });

  it("opens premium audio of a partner's places and walk stops, and locks it again at the end (#499)", async () => {
    const db = getDb();
    // Earlier cases leave the tour with their own partner.
    // A City Pass walk, so that only the partnership can open its audio.
    await db.update(toursTable).set({ partnerId: null, requiresCityPass: true, updatedAt: sql`updated_at` }).where(eq(toursTable.id, tourId));
    const stops = await db.select({ id: placesTable.id, slug: placesTable.slug }).from(tourStopsTable)
      .innerJoin(placesTable, eq(tourStopsTable.placeId, placesTable.id)).where(eq(tourStopsTable.tourId, tourId));
    const stop = stops.find(({ id }) => id !== placeId)!;
    const audioKey = "11111111-4870-4487-8487-000000000003";
    const [audio] = await db.insert(mediaAssetsTable).values({
      assetKey: audioKey, cityId, kind: "audio", sourceType: "upload", objectKey: "partner-it/stop.mp3",
      originalFilename: "stop.mp3", mimeType: "audio/mpeg", sizeBytes: 100, locale: "sv",
      approvalStatus: "approved", accessLevel: "premium", storageProvider: "r2",
    }).returning();
    await db.insert(placeMediaTable).values({ placeId: stop.id, mediaAssetId: audio!.id, purpose: "audio", position: 0, locale: "sv", createdByUserId: actor });
    const state = async () => {
      const snapshot = await getPublicCitySnapshot("lubeck", "database");
      const { place } = toLocalizedPublicPlaceResponse(snapshot, stop.slug, "sv");
      return {
        free: place.freeAccess === true,
        listed: place.media.some(({ assetKey }) => assetKey === audioKey),
        file: await getPublicMediaDeliveryAsset(audioKey),
        freePlaces: snapshot.partners?.freePlaces.length ?? 0,
      };
    };
    const locked = { free: false, listed: false, file: undefined, freePlaces: 0 };
    try {
      let partner = await createPartner(input({ slug: "partner-it-free" }), actor);
      await attachPartnerContent(partner.id, "tour", tourId, actor);
      // Not approved yet: still locked.
      expect(await state()).toEqual(locked);
      partner = await submitPartner(partner.id, actor);
      await publishPartner(partner.id, actor, partner.updatedAt.toISOString());
      const open = { free: true, listed: true, file: expect.objectContaining({ kind: "audio", freePremium: true }) };
      expect(await state()).toEqual({ ...open, freePlaces: stops.length });

      await setPartnershipEnded(partner.id, true, actor);
      expect(await state()).toEqual(locked);
      await setPartnershipEnded(partner.id, false, actor);

      // The same holds for a place the partner owns directly, and only that place.
      await detachPartnerContent(partner.id, "tour", tourId, actor);
      expect(await state()).toEqual(locked);
      await attachPartnerContent(partner.id, "place", stop.id, actor);
      expect(await state()).toEqual({ ...open, freePlaces: 1 });
      await setPartnershipEnded(partner.id, true, actor);
      expect(await state()).toEqual(locked);

      // City Pass: the public answer names the walk and its size, never its route.
      const walk = async () => toLocalizedPublicCitySummaryResponse(await getPublicCitySnapshot("lubeck", "database"), "en").tours[0]!;
      expect(await walk()).toMatchObject({ stops: [], cityPass: { stopCount: stops.length } });
      expect(await getPremiumPlaceAudio("lubeck", stop.slug, "sv")).toMatchObject({ assetKey: audioKey });
      // A free walk opens the audio of its stops, without the partner's AI allowance.
      await db.update(toursTable).set({ requiresCityPass: false, updatedAt: sql`updated_at` }).where(eq(toursTable.id, tourId));
      expect(await state()).toEqual({ ...open, free: false, freePlaces: 0 });
      expect((await walk()).stops).toHaveLength(stops.length);
      expect(await walk()).not.toHaveProperty("cityPass");
    } finally {
      await db.update(toursTable).set({ requiresCityPass: false, updatedAt: sql`updated_at` }).where(eq(toursTable.id, tourId));
      await db.delete(placeMediaTable).where(eq(placeMediaTable.mediaAssetId, audio!.id));
    }
  });

  it("offers QR codes for the partner's published content only (#497)", async () => {
    const db = getDb();
    await db.update(toursTable).set({ partnerId: null, updatedAt: sql`updated_at` }).where(eq(toursTable.id, tourId));
    const partner = await createPartner(input({ slug: "partner-it-qr" }), actor);
    await attachPartnerContent(partner.id, "place", placeId, actor);
    await attachPartnerContent(partner.id, "tour", tourId, actor);
    const [draft] = await db.insert(placesTable).values({
      cityId, slug: "partner-it-draft", tags: [], category: "see", latitude: 53.86, longitude: 10.68, durationMinutes: 10,
      environment: "indoor", pricing: "free", partnerId: partner.id,
    }).returning();
    try {
      const codes = await loadPartnerQrCodes(partner.id);
      expect([...codes.places.keys()]).toEqual([placeId]);
      expect([...codes.tours.keys()]).toEqual([tourId]);
      expect(codes.places.get(placeId)).toMatchObject({
        url: "https://getcitywalk.com/open/lubeck/holstentor?intent=place&utm_source=qr",
        svg: expect.stringContaining("<svg"), fileName: "citywalk-lubeck-holstentor.svg",
      });
      expect((await loadPartnerQrCodes(partner.id + 1000)).places.size).toBe(0);
    } finally {
      await db.delete(placesTable).where(eq(placesTable.id, draft!.id));
      await detachPartnerContent(partner.id, "place", placeId, actor);
      await detachPartnerContent(partner.id, "tour", tourId, actor);
    }
  });

  it("fixes the slug of a partner walk once it has been published (#497)", async () => {
    const db = getDb();
    const draft = (slug: string) => ({
      cityId, slug, publicationStatus: "draft" as const, localizations: [{ locale: "en" as const, title: "QR walk" }],
      stops: [{ placeId, position: 1 }],
    });
    const walk = await createCmsTour(draft("partner-it-walk"), actor);
    const rename = async (slug: string) =>
      updateCmsTour(walk.id, draft(slug), actor, (await getCmsTour(walk.id))!.updatedAt.toISOString());
    // The setting survives a save that does not mention it.
    await updateCmsTour(walk.id, { ...draft("partner-it-walk"), requiresCityPass: true }, actor, (await getCmsTour(walk.id))!.updatedAt.toISOString());
    await rename("partner-it-walk");
    expect((await getCmsTour(walk.id))!.requiresCityPass).toBe(true);
    const partner = await createPartner(input({ slug: "partner-it-walks" }), actor);
    try {
      await attachPartnerContent(partner.id, "tour", walk.id, actor);
      await rename("partner-it-walk-two");
      await db.update(toursTable).set({ publicationStatus: "published" }).where(eq(toursTable.id, walk.id));
      await expect(rename("partner-it-walk-three")).rejects.toThrow("printed QR codes");
      // Other edits still work, and the draft they leave behind does not reopen the slug.
      await rename("partner-it-walk-two");
      expect((await getCmsTour(walk.id))?.publicationStatus).toBe("draft");
      await expect(rename("partner-it-walk-three")).rejects.toThrow("printed QR codes");
      // Walks without a partner have no printed codes.
      await detachPartnerContent(partner.id, "tour", walk.id, actor);
      await rename("partner-it-walk-three");
    } finally {
      await db.delete(toursTable).where(eq(toursTable.id, walk.id));
    }
  });

  it("opens the listening page for published stops of active partners only, with anonymous totals (#493)", async () => {
    const db = getDb();
    const partner = await createPartner(input({ slug: "partner-it-listen" }), actor);
    await attachPartnerContent(partner.id, "place", placeId, actor);
    vi.stubEnv("CITYWALK_CONTENT_SOURCE", "database");
    const listen = async (query = "") => listenPage(new Request(`https://example.test/listen/lubeck/holstentor${query}`), {
      params: Promise.resolve({ citySlug: "lubeck", placeSlug: "holstentor" }),
    });
    const set = (values: Partial<typeof placesTable.$inferInsert>) => db.update(placesTable).set(values).where(eq(placesTable.id, placeId));
    const [before] = await db.select().from(placesTable).where(eq(placesTable.id, placeId));
    try {
      // The partner itself is not approved yet.
      expect(await findPartnerStop("lubeck", "holstentor")).toBeUndefined();
      expect((await listen()).status).toBe(404);

      await db.update(partnersTable).set({ publishedProfile: { type: "museum", name: "Listen Museum" } }).where(eq(partnersTable.id, partner.id));
      const stop = await findPartnerStop("lubeck", "holstentor");
      expect(stop).toEqual({ placeId, partnerId: partner.id });
      const response = await listen("?lang=de");
      expect(response.status).toBe(200);
      const html = await response.text();
      expect(html).toContain("Listen Museum");
      expect(html).toContain('<html lang="de"');

      const month = new Date("2026-12-31T23:59:59Z");
      await Promise.all([1, 2, 3].map(() => countListenEvent(stop!, "scan", "en", month)));
      await countListenEvent(stop!, "play", "en", month);
      const rows = await db.select().from(partnerListenCountsTable).where(eq(partnerListenCountsTable.partnerId, partner.id));
      expect(rows.map(({ event, count }) => [event, count]).sort()).toEqual([["play", 1], ["scan", 3]]);
      expect(Object.keys(rows[0]!).sort()).toEqual(["count", "event", "locale", "month", "partnerId", "placeId"]);
      expect(rows[0]!.month).toBe("2026-12-01");

      await set({ publicationStatus: "archived" });
      expect(await findPartnerStop("lubeck", "holstentor")).toBeUndefined();
      await set({ publicationStatus: before!.publicationStatus });
      await setPartnershipEnded(partner.id, true, actor);
      expect(await findPartnerStop("lubeck", "holstentor")).toBeUndefined();
      expect((await listen()).status).toBe(404);
    } finally {
      vi.unstubAllEnvs();
      await set({ publicationStatus: before!.publicationStatus });
      await detachPartnerContent(partner.id, "place", placeId, actor);
    }
  });

  it("refuses content and logos of another city, and content that already has a partner", async () => {
    const first = await createPartner(input({ slug: "partner-it-first" }), actor);
    const second = await createPartner(input({ slug: "partner-it-second" }), actor);
    const elsewhere = await createPartner(input({ slug: "partner-it-elsewhere", cityId: otherCityId, logoMediaAssetId: "" }), actor);
    await attachPartnerContent(first.id, "place", placeId, actor);
    await expect(attachPartnerContent(second.id, "place", placeId, actor)).rejects.toThrow("does not belong to a partner");
    await expect(detachPartnerContent(second.id, "place", placeId, actor)).rejects.toThrow();
    await detachPartnerContent(first.id, "place", placeId, actor);
    await expect(attachPartnerContent(elsewhere.id, "place", placeId, actor)).rejects.toThrow("from this city");
    await expect(createPartner(input({ slug: "partner-it-bad-logo", cityId: otherCityId }), actor)).rejects.toThrow("logo");
    await expect(createPartner(input({ slug: "partner-it-first" }), actor)).rejects.toThrow("slug");
    // The database itself refuses cross-city ownership as well.
    await expect(getDb().update(placesTable).set({ partnerId: elsewhere.id }).where(eq(placesTable.id, placeId))).rejects.toThrow();
  });

  it("drops the logo, not the branding, once the image is no longer public", async () => {
    let partner = await createPartner(input({ slug: "partner-it-rights" }), actor);
    await attachPartnerContent(partner.id, "place", placeId, actor);
    partner = await submitPartner(partner.id, actor);
    await publishPartner(partner.id, actor, partner.updatedAt.toISOString());
    expect((await read()).card.partner?.logo).toBeDefined();
    await getDb().update(mediaAssetsTable).set({ accessLevel: "premium" }).where(eq(mediaAssetsTable.id, logoIds[0]!));
    const { card } = await read();
    expect(card.partner).toMatchObject({ name: "Partner Museum" });
    expect(card.partner?.logo).toBeUndefined();
  });
});
