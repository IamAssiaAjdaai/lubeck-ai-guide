import { localSeasonDate, parseSeasonalWindow } from "../../../../packages/traveler-core/src/seasonalWindow";
import "server-only";

import { and, asc, desc, eq, inArray, or, sql, type AnyColumn } from "drizzle-orm";

import { getDb } from "@/db/client";
import {
  citiesTable,
  cityLocalizationsTable,
  citySourcesTable,
  contentTagsTable,
  contentSourcesTable,
  contentWorkflowEventsTable,
  placeContentTagsTable,
  placeLocalizationsTable,
  placeRevisionsTable,
  placeSourcesTable,
  placesTable,
  tourLocalizationsTable,
  toursTable,
  tourStopsTable,
} from "@/db/schema";
import {
  getEditorialTransition,
  isRequiredSourceValid,
} from "@/lib/admin/content/editorialWorkflow";
import type { ContentSourceInput } from "@/lib/admin/content/sources";
import type {
  CityInput,
  PlaceInput,
  PublicationStatus,
  TourInput,
} from "@/lib/admin/content/validation";
import {
  CROSS_CITY_PLACE_MOVE_ERROR,
  PUBLISHED_TOUR_PLACE_ARCHIVE_ERROR,
  getPublishedTourGraphError,
  hasCrossCityTourReference,
} from "@/lib/admin/content/graphIntegrity";
import { assertEntityMovePreservesMediaCity } from "@/lib/media/repository.server";
import { isLocale } from "@/lib/i18n";
import type {
  PlaceRevisionLocalization,
  PlaceRevisionSnapshot,
} from "@/lib/admin/content/placeRevision";

// Optimistic-concurrency version check. The form round-trips updated_at as a
// JavaScript Date (millisecond precision), while rows stamped by the database's
// now() (seed, imports) carry microseconds; compare at millisecond precision so
// those rows stay editable.
export function sameVersion(column: AnyColumn, expectedUpdatedAt: string) {
  return sql`date_trunc('milliseconds', ${column}) = ${new Date(expectedUpdatedAt).toISOString()}::timestamptz`;
}

export class CmsContentNotFoundError extends Error {
  constructor(entity: string) {
    super(`${entity} was not found.`);
    this.name = "CmsContentNotFoundError";
  }
}

export class CmsContentConflictError extends Error {
  constructor() {
    super("This record changed after you opened it. Reload before saving.");
    this.name = "CmsContentConflictError";
  }
}

export class CmsContentIntegrityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CmsContentIntegrityError";
  }
}

export async function listCmsCities() {
  const db = getDb();
  const [cities, localizations, places, tours] = await Promise.all([
    db.select().from(citiesTable).orderBy(asc(citiesTable.slug)),
    db.select().from(cityLocalizationsTable),
    db.select({ cityId: placesTable.cityId }).from(placesTable),
    db.select({ cityId: toursTable.cityId }).from(toursTable),
  ]);
  return cities.map((city) => ({
    ...city,
    localizations: localizations.filter(({ cityId }) => cityId === city.id),
    placeCount: places.filter(({ cityId }) => cityId === city.id).length,
    tourCount: tours.filter(({ cityId }) => cityId === city.id).length,
  }));
}

export async function getCmsCity(id: number) {
  const db = getDb();
  const [city] = await db
    .select()
    .from(citiesTable)
    .where(eq(citiesTable.id, id))
    .limit(1);
  if (!city) return undefined;
  const [localizations, sourceLinks] = await Promise.all([
    db
      .select()
      .from(cityLocalizationsTable)
      .where(eq(cityLocalizationsTable.cityId, id))
      .orderBy(asc(cityLocalizationsTable.locale)),
    db
      .select({
        source: contentSourcesTable,
        required: citySourcesTable.required,
      })
      .from(citySourcesTable)
      .innerJoin(
        contentSourcesTable,
        eq(citySourcesTable.sourceId, contentSourcesTable.id),
      )
      .where(eq(citySourcesTable.cityId, id))
      .orderBy(asc(contentSourcesTable.publisher), asc(contentSourcesTable.title)),
  ]);
  return { ...city, localizations, sourceLinks };
}

export async function createOrReuseCmsSourceForCity(
  cityId: number,
  input: ContentSourceInput,
  actorId: string,
) {
  return getDb().transaction(async (tx) => {
    const [city] = await tx
      .select({ id: citiesTable.id })
      .from(citiesTable)
      .where(eq(citiesTable.id, cityId))
      .for("update")
      .limit(1);
    if (!city) throw new CmsContentNotFoundError("City");

    const now = new Date();
    const [created] = await tx
      .insert(contentSourcesTable)
      .values({
        ...input,
        createdByUserId: actorId,
        updatedByUserId: actorId,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoNothing({ target: contentSourcesTable.canonicalUrl })
      .returning();
    const source = created ?? (await tx
      .select()
      .from(contentSourcesTable)
      .where(eq(contentSourcesTable.canonicalUrl, input.canonicalUrl))
      .limit(1))[0];
    if (!source) throw new CmsContentIntegrityError("Source creation failed.");

    await tx
      .insert(citySourcesTable)
      .values({
        cityId,
        sourceId: source.id,
        required: true,
        createdByUserId: actorId,
        createdAt: now,
      })
      .onConflictDoNothing();
    return source;
  });
}

export async function createCmsCity(input: CityInput, actorId: string) {
  const db = getDb();
  return db.transaction(async (tx) => {
    const now = new Date();
    const [city] = await tx
      .insert(citiesTable)
      .values({
        slug: input.slug,
        name: input.localizations[0]?.name ?? input.slug,
        countryCode: input.countryCode,
        timezone: input.timezone,
        publicationStatus: input.publicationStatus,
        createdByUserId: actorId,
        updatedByUserId: actorId,
        createdAt: now,
        updatedAt: now,
      })
      .returning();
    if (!city) throw new CmsContentIntegrityError("City creation failed.");
    if (input.localizations.length > 0) {
      await tx.insert(cityLocalizationsTable).values(
        input.localizations.map((localization) => ({
          cityId: city.id,
          ...localization,
          createdByUserId: actorId,
          updatedByUserId: actorId,
          createdAt: now,
          updatedAt: now,
        })),
      );
    }
    return city;
  });
}

export async function updateCmsCity(
  id: number,
  input: CityInput,
  actorId: string,
  expectedUpdatedAt: string,
) {
  const db = getDb();
  return db.transaction(async (tx) => {
    const [current] = await tx
      .select({ id: citiesTable.id, publicationStatus: citiesTable.publicationStatus })
      .from(citiesTable)
      .where(eq(citiesTable.id, id))
      .for("update")
      .limit(1);
    if (!current) throw new CmsContentNotFoundError("City");
    const publicationStatus = invalidatedStatus(current.publicationStatus);
    const now = new Date();
    const [city] = await tx
      .update(citiesTable)
      .set({
        slug: input.slug,
        name: input.localizations[0]?.name ?? input.slug,
        countryCode: input.countryCode,
        timezone: input.timezone,
        publicationStatus,
        updatedByUserId: actorId,
        updatedAt: now,
      })
      .where(
        and(
          eq(citiesTable.id, id),
          sameVersion(citiesTable.updatedAt, expectedUpdatedAt),
        ),
      )
      .returning();
    if (!city) {
      const [exists] = await tx
        .select({ id: citiesTable.id })
        .from(citiesTable)
        .where(eq(citiesTable.id, id))
        .limit(1);
      if (!exists) throw new CmsContentNotFoundError("City");
      throw new CmsContentConflictError();
    }
    for (const localization of input.localizations) {
      await tx
        .insert(cityLocalizationsTable)
        .values({
          cityId: id,
          ...localization,
          createdByUserId: actorId,
          updatedByUserId: actorId,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: [cityLocalizationsTable.cityId, cityLocalizationsTable.locale],
          set: {
            name: localization.name,
            shortDescription: localization.shortDescription,
            description: localization.description,
            updatedByUserId: actorId,
            updatedAt: now,
          },
        });
    }
    await recordMaterialEditIfNeeded(
      tx,
      "city",
      id,
      current.publicationStatus,
      publicationStatus,
      actorId,
      now,
    );
    return city;
  });
}

export async function listCmsTags() {
  return getDb()
    .select()
    .from(contentTagsTable)
    .orderBy(asc(contentTagsTable.slug));
}

export async function listCmsPlaces() {
  const db = getDb();
  const [places, cities, localizations, tagRelations, tags] = await Promise.all([
    db.select().from(placesTable).orderBy(asc(placesTable.slug)),
    db.select().from(citiesTable),
    db.select().from(placeLocalizationsTable),
    db.select().from(placeContentTagsTable),
    db.select().from(contentTagsTable),
  ]);
  return places.map((place) => {
    const tagIds = tagRelations
      .filter(({ placeId }) => placeId === place.id)
      .map(({ tagId }) => tagId);
    return {
      ...place,
      city: cities.find(({ id }) => id === place.cityId),
      localizations: localizations.filter(({ placeId }) => placeId === place.id),
      tags: tags.filter(({ id }) => tagIds.includes(id)),
    };
  });
}

export async function getCmsPlace(id: number) {
  const db = getDb();
  const [place] = await db
    .select()
    .from(placesTable)
    .where(eq(placesTable.id, id))
    .limit(1);
  if (!place) return undefined;

  const [city, localizations, tags, sourceLinks, workflowEvents, publishedRevision] = await Promise.all([
    db
      .select()
      .from(citiesTable)
      .where(eq(citiesTable.id, place.cityId))
      .limit(1)
      .then((rows) => rows[0]),
    db
      .select()
      .from(placeLocalizationsTable)
      .where(eq(placeLocalizationsTable.placeId, id))
      .orderBy(asc(placeLocalizationsTable.locale)),
    db
      .select()
      .from(contentTagsTable)
      .innerJoin(placeContentTagsTable, eq(contentTagsTable.id, placeContentTagsTable.tagId))
      .where(eq(placeContentTagsTable.placeId, id))
      .orderBy(asc(contentTagsTable.slug))
      .then((rows) => rows.map(({ content_tags }) => content_tags)),
    db
      .select({
        source: contentSourcesTable,
        required: placeSourcesTable.required,
      })
      .from(placeSourcesTable)
      .innerJoin(
        contentSourcesTable,
        eq(placeSourcesTable.sourceId, contentSourcesTable.id),
      )
      .where(eq(placeSourcesTable.placeId, id))
      .orderBy(asc(contentSourcesTable.publisher), asc(contentSourcesTable.title)),
    listCmsWorkflowEvents("place", id),
    db
      .select()
      .from(placeRevisionsTable)
      .where(
        and(
          eq(placeRevisionsTable.placeId, id),
          eq(placeRevisionsTable.isCurrent, true),
        ),
      )
      .limit(1)
      .then((rows) => rows[0]),
  ]);
  return {
    ...place,
    city,
    localizations,
    tags,
    sourceLinks,
    workflowEvents,
    publishedRevision,
  };
}

export async function listCmsWorkflowEvents(
  entityType: "city" | "place" | "tour",
  entityId: number,
) {
  return getDb()
    .select()
    .from(contentWorkflowEventsTable)
    .where(
      and(
        eq(contentWorkflowEventsTable.entityType, entityType),
        eq(contentWorkflowEventsTable.entityId, entityId),
      ),
    )
    .orderBy(asc(contentWorkflowEventsTable.createdAt));
}

export async function createOrReuseCmsSourceForPlace(placeId: number, input: ContentSourceInput, actorId: string) {
  return getDb().transaction(tx => createOrReuseCmsSourceForPlaceInTransaction(tx, placeId, input, actorId));
}

export async function createOrReuseCmsSourceForPlaceInTransaction(tx: CmsTransaction, placeId: number, input: ContentSourceInput, actorId: string) {
  await lockCmsPlace(tx, placeId);
  const now = new Date();
  const [created] = await tx
    .insert(contentSourcesTable)
    .values({ ...input, createdByUserId: actorId, updatedByUserId: actorId, createdAt: now, updatedAt: now })
    .onConflictDoNothing({ target: contentSourcesTable.canonicalUrl })
    .returning();
  const source = created ?? (await tx
    .select()
    .from(contentSourcesTable)
    .where(eq(contentSourcesTable.canonicalUrl, input.canonicalUrl))
    .limit(1))[0];
  if (!source) throw new CmsContentIntegrityError("Source creation failed.");
  await tx
    .insert(placeSourcesTable)
    .values({ placeId, sourceId: source.id, required: true, createdByUserId: actorId, createdAt: now })
    .onConflictDoNothing();
  return source;
}

export async function createCmsPlace(input: PlaceInput, actorId: string) {
  return getDb().transaction(tx => createCmsPlaceInTransaction(tx, input, actorId));
}

export async function createCmsPlaceInTransaction(tx: CmsTransaction, input: PlaceInput, actorId: string) {
  await assertCityExists(tx, input.cityId);
  const now = new Date();
  const [place] = await tx
    .insert(placesTable)
    .values({
      cityId: input.cityId,
      slug: input.slug,
      category: input.category,
      latitude: input.latitude,
      longitude: input.longitude,
      durationMinutes: input.durationMinutes,
      environment: input.environment,
      pricing: input.pricing,
      status: input.status,
      season: input.season,
      statusVerifiedAt: input.statusVerifiedAt,
      visitNoteVerifiedAt: input.visitNoteVerifiedAt,
      visitNoteValidUntil: input.visitNoteValidUntil,
      image: input.image,
      practicalInfo: input.practicalInfo ?? null,
      practicalInfoVerifiedAt: input.practicalInfoVerifiedAt ?? null,
      mustSee: input.mustSee ?? false,
      practicalKind: input.practicalKind ?? null,
      tags: [...input.tagSlugs],
      publicationStatus: input.publicationStatus,
      createdByUserId: actorId,
      updatedByUserId: actorId,
      createdAt: now,
      updatedAt: now,
    })
    .returning();
  if (!place) throw new CmsContentIntegrityError("Place creation failed.");
  await savePlaceLocalizations(tx, place.id, input, actorId, now);
  await replacePlaceTags(tx, place.id, input.tagSlugs);
  return place;
}

export async function updateCmsPlace(
  id: number,
  input: PlaceInput,
  actorId: string,
  expectedUpdatedAt: string,
) {
  return getDb().transaction((tx) => updateCmsPlaceInTransaction(tx, id, input, actorId, expectedUpdatedAt));
}

export async function updateCmsPlaceInTransaction(
  tx: CmsTransaction,
  id: number,
  input: PlaceInput,
  actorId: string,
  expectedUpdatedAt: string,
) {
  await assertCityExists(tx, input.cityId);
  const current = await lockCmsPlace(tx, id);
  if (current.cityId !== input.cityId) {
    assertPartnerAllowsCityMove(current.partnerId);
    await assertPlaceMovePreservesTourCities(tx, id, input.cityId);
    await assertPlaceWithLiveRevisionCannotChangeIdentity(tx, id, "city");
    await assertEntityMovePreservesMediaCity(tx, "place", id, input.cityId);
  }
  if (current.slug !== input.slug) {
    await assertPlaceWithLiveRevisionCannotChangeIdentity(tx, id, "slug");
  }
  const publicationStatus = invalidatedStatus(current.publicationStatus);
  const now = new Date();
  const [place] = await tx
    .update(placesTable)
    .set({
      cityId: input.cityId,
      slug: input.slug,
      category: input.category,
      latitude: input.latitude,
      longitude: input.longitude,
      durationMinutes: input.durationMinutes,
      environment: input.environment,
      pricing: input.pricing,
      status: input.status,
        season: input.season,
      statusVerifiedAt: input.statusVerifiedAt,
      visitNoteVerifiedAt: input.visitNoteVerifiedAt,
      visitNoteValidUntil: input.visitNoteValidUntil,
      image: input.image,
      practicalInfo: input.practicalInfo ?? null,
      practicalInfoVerifiedAt: input.practicalInfoVerifiedAt ?? null,
      mustSee: input.mustSee ?? false,
      practicalKind: input.practicalKind ?? null,
      tags: [...input.tagSlugs],
      publicationStatus,
      updatedByUserId: actorId,
      updatedAt: now,
    })
    .where(
      and(
        eq(placesTable.id, id),
        sameVersion(placesTable.updatedAt, expectedUpdatedAt),
      ),
    )
    .returning();
  if (!place) {
    const [exists] = await tx
      .select({ id: placesTable.id })
      .from(placesTable)
      .where(eq(placesTable.id, id))
      .limit(1);
    if (!exists) throw new CmsContentNotFoundError("Place");
    throw new CmsContentConflictError();
  }
  await savePlaceLocalizations(tx, id, input, actorId, now);
  await replacePlaceTags(tx, id, input.tagSlugs);
  await recordMaterialEditIfNeeded(
    tx,
    "place",
    id,
    current.publicationStatus,
    publicationStatus,
    actorId,
    now,
  );
  return place;
}

export async function listCmsTours() {
  const db = getDb();
  const [tours, cities, localizations, stops] = await Promise.all([
    db.select().from(toursTable).orderBy(asc(toursTable.slug)),
    db.select().from(citiesTable),
    db.select().from(tourLocalizationsTable),
    db.select().from(tourStopsTable).orderBy(asc(tourStopsTable.position)),
  ]);
  return tours.map((tour) => ({
    ...tour,
    city: cities.find(({ id }) => id === tour.cityId),
    localizations: localizations.filter(({ tourId }) => tourId === tour.id),
    stops: stops.filter(({ tourId }) => tourId === tour.id),
  }));
}

export async function getCmsTour(id: number) {
  const db = getDb();
  const [tour] = await db
    .select()
    .from(toursTable)
    .where(eq(toursTable.id, id))
    .limit(1);
  if (!tour) return undefined;

  const [city, localizations, stops] = await Promise.all([
    db
      .select()
      .from(citiesTable)
      .where(eq(citiesTable.id, tour.cityId))
      .limit(1)
      .then((rows) => rows[0]),
    db
      .select()
      .from(tourLocalizationsTable)
      .where(eq(tourLocalizationsTable.tourId, id))
      .orderBy(asc(tourLocalizationsTable.locale)),
    db
      .select()
      .from(tourStopsTable)
      .where(eq(tourStopsTable.tourId, id))
      .orderBy(asc(tourStopsTable.position)),
  ]);
  return { ...tour, city, localizations, stops };
}

export async function createCmsTour(input: TourInput, actorId: string) {
  const db = getDb();
  return db.transaction(async (tx) => {
    await assertTourRelations(tx, input);
    const now = new Date();
    const [tour] = await tx
      .insert(toursTable)
      .values({
        cityId: input.cityId,
        slug: input.slug,
        publicationStatus: input.publicationStatus,
        estimatedDurationMinutes: input.estimatedDurationMinutes,
        requiresCityPass: input.requiresCityPass,
        createdByUserId: actorId,
        updatedByUserId: actorId,
        createdAt: now,
        updatedAt: now,
      })
      .returning();
    if (!tour) throw new CmsContentIntegrityError("Tour creation failed.");
    await saveTourChildren(tx, tour.id, input, actorId, now);
    return tour;
  });
}

export async function updateCmsTour(
  id: number,
  input: TourInput,
  actorId: string,
  expectedUpdatedAt: string,
) {
  const db = getDb();
  return db.transaction(async (tx) => {
    const current = await lockCmsTour(tx, id);
    if (current.cityId !== input.cityId) {
      assertPartnerAllowsCityMove(current.partnerId);
      await assertEntityMovePreservesMediaCity(tx, "tour", id, input.cityId);
    }
    if (current.slug !== input.slug && current.partnerId !== null) {
      await assertPartnerTourNeverPublished(tx, id, current.publicationStatus);
    }
    const publicationStatus = invalidatedStatus(current.publicationStatus);
    await assertTourRelations(tx, { ...input, publicationStatus });
    const now = new Date();
    const [tour] = await tx
      .update(toursTable)
      .set({
        cityId: input.cityId,
        slug: input.slug,
        publicationStatus,
        estimatedDurationMinutes: input.estimatedDurationMinutes,
        requiresCityPass: input.requiresCityPass,
        updatedByUserId: actorId,
        updatedAt: now,
      })
      .where(
        and(
          eq(toursTable.id, id),
          sameVersion(toursTable.updatedAt, expectedUpdatedAt),
        ),
      )
      .returning();
    if (!tour) {
      const [exists] = await tx
        .select({ id: toursTable.id })
        .from(toursTable)
        .where(eq(toursTable.id, id))
        .limit(1);
      if (!exists) throw new CmsContentNotFoundError("Tour");
      throw new CmsContentConflictError();
    }
    await saveTourChildren(tx, id, input, actorId, now);
    await recordMaterialEditIfNeeded(
      tx,
      "tour",
      id,
      current.publicationStatus,
      publicationStatus,
      actorId,
      now,
    );
    return tour;
  });
}

export async function setCmsPublicationStatus(
  entity: "city" | "place" | "tour",
  id: number,
  status: PublicationStatus,
  actorId: string,
) {
  return getDb().transaction(async (tx) => {
    const current = await lockCmsEntity(tx, entity, id);
    const transition = getEditorialTransition(current.publicationStatus, status);
    if (!transition) {
      throw new CmsContentIntegrityError(
        `Cannot transition ${current.publicationStatus} to ${status}.`,
      );
    }
    if (entity === "tour" && status === "published") {
      await assertStoredTourCanBePublished(tx, id);
    }
    if (status === "published") {
      await assertStoredLocalizationExists(tx, entity, id);
    }
    if (entity === "place" && status === "published") {
      await assertPlaceHasValidRequiredSource(tx, id);
      await publishPlaceRevision(tx, id, actorId);
    }
    if (entity === "place" && status === "archived") {
      await assertPlaceCanBeArchived(tx, id);
      await tx
        .update(placeRevisionsTable)
        .set({ isCurrent: false })
        .where(
          and(
            eq(placeRevisionsTable.placeId, id),
            eq(placeRevisionsTable.isCurrent, true),
          ),
        );
    }
    const table =
      entity === "city"
        ? citiesTable
        : entity === "place"
          ? placesTable
          : toursTable;
    const now = new Date();
    const [record] = await tx
      .update(table)
      .set({
        publicationStatus: status,
        updatedByUserId: actorId,
        updatedAt: now,
      })
      .where(eq(table.id, id))
      .returning();
    if (!record) throw new CmsContentNotFoundError(entity);
    await tx.insert(contentWorkflowEventsTable).values({
      entityType: entity,
      entityId: id,
      action: transition.action,
      fromStatus: current.publicationStatus,
      toStatus: status,
      actorUserId: actorId,
      createdAt: now,
    });
    return record;
  });
}

export async function withdrawCmsPublishedPlaceRevision(
  id: number,
  actorId: string,
) {
  return getDb().transaction(async (tx) => {
    const place = await lockCmsEntity(tx, "place", id);
    if (place.publicationStatus !== "draft") {
      throw new CmsContentIntegrityError(
        "Only a working draft may withdraw its current published revision.",
      );
    }
    await assertPlaceCanBeArchived(tx, id);
    const [revision] = await tx
      .select({ id: placeRevisionsTable.id })
      .from(placeRevisionsTable)
      .where(
        and(
          eq(placeRevisionsTable.placeId, id),
          eq(placeRevisionsTable.isCurrent, true),
        ),
      )
      .for("update")
      .limit(1);
    if (!revision) {
      throw new CmsContentIntegrityError(
        "This draft has no current published revision to withdraw.",
      );
    }
    await tx
      .update(placeRevisionsTable)
      .set({ isCurrent: false })
      .where(eq(placeRevisionsTable.id, revision.id));
    await tx.insert(contentWorkflowEventsTable).values({
      entityType: "place",
      entityId: id,
      action: "published_revision_withdrawn",
      fromStatus: "draft",
      toStatus: "draft",
      actorUserId: actorId,
      createdAt: new Date(),
    });
    return { placeId: id, revisionId: revision.id };
  });
}

export async function deleteCmsDraft(
  entity: "city" | "place" | "tour",
  id: number,
) {
  const db = getDb();
  const table =
    entity === "city"
      ? citiesTable
      : entity === "place"
        ? placesTable
        : toursTable;
  if (entity === "city") {
    const [places, tours] = await Promise.all([
      db.select({ id: placesTable.id }).from(placesTable).where(eq(placesTable.cityId, id)),
      db.select({ id: toursTable.id }).from(toursTable).where(eq(toursTable.cityId, id)),
    ]);
    if (places.length || tours.length) {
      throw new CmsContentIntegrityError(
        "A city with places or tours cannot be deleted.",
      );
    }
  }
  const [deleted] = await db
    .delete(table)
    .where(and(eq(table.id, id), eq(table.publicationStatus, "draft")))
    .returning();
  if (!deleted) {
    throw new CmsContentIntegrityError(
      "Only an existing draft record can be permanently deleted.",
    );
  }
  return deleted;
}

async function assertCityExists(
  tx: Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0],
  cityId: number,
) {
  const [city] = await tx
    .select({
      id: citiesTable.id,
      publicationStatus: citiesTable.publicationStatus,
    })
    .from(citiesTable)
    .where(eq(citiesTable.id, cityId))
    .for("update")
    .limit(1);
  if (!city) throw new CmsContentIntegrityError("City does not exist.");
  return city;
}

async function assertTourRelations(
  tx: Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0],
  input: Readonly<{
    cityId: number;
    publicationStatus: PublicationStatus;
    stops: readonly Readonly<{ placeId: number }>[];
  }>,
) {
  const city = await assertCityExists(tx, input.cityId);
  if (input.stops.length === 0) {
    if (input.publicationStatus === "published") {
      throw new CmsContentIntegrityError(
        "Published tours require at least one stop.",
      );
    }
    return;
  }
  const placeIds = input.stops.map(({ placeId }) => placeId);
  const records = await tx
    .select({
      id: placesTable.id,
      cityId: placesTable.cityId,
      publicationStatus: placesTable.publicationStatus,
    })
    .from(placesTable)
    .where(inArray(placesTable.id, placeIds))
    .for("update");
  if (
    records.length !== placeIds.length ||
    records.some(({ cityId }) => cityId !== input.cityId)
  ) {
    throw new CmsContentIntegrityError(
      "Every tour stop must exist and belong to the tour city.",
    );
  }
  if (input.publicationStatus === "published") {
    const currentRevisions = await tx
      .select({ placeId: placeRevisionsTable.placeId })
      .from(placeRevisionsTable)
      .where(
        and(
          inArray(placeRevisionsTable.placeId, placeIds),
          eq(placeRevisionsTable.isCurrent, true),
        ),
      );
    const livePlaceIds = new Set(currentRevisions.map(({ placeId }) => placeId));
    const graphError = getPublishedTourGraphError(
      city.publicationStatus,
      records.map(({ id, publicationStatus }) =>
        publicationStatus === "published" || livePlaceIds.has(id)
          ? "published"
          : publicationStatus,
      ),
    );
    if (graphError) throw new CmsContentIntegrityError(graphError);
  }
}

type CmsTransaction = Parameters<
  Parameters<ReturnType<typeof getDb>["transaction"]>[0]
>[0];

function assertPartnerAllowsCityMove(partnerId: number | null) {
  if (partnerId !== null) {
    throw new CmsContentIntegrityError("Remove this content from its partner before moving it to another city.");
  }
}

/**
 * Printed QR codes contain the slug (#497). Editing a published walk returns it
 * to draft, so the history decides and not only the current status.
 */
async function assertPartnerTourNeverPublished(tx: CmsTransaction, tourId: number, status: PublicationStatus) {
  const [published] = status === "published" ? [true] : await tx
    .select({ id: contentWorkflowEventsTable.id })
    .from(contentWorkflowEventsTable)
    .where(and(
      eq(contentWorkflowEventsTable.entityType, "tour"),
      eq(contentWorkflowEventsTable.entityId, tourId),
      or(eq(contentWorkflowEventsTable.fromStatus, "published"), eq(contentWorkflowEventsTable.toStatus, "published")),
    ))
    .limit(1);
  if (published) {
    throw new CmsContentIntegrityError("The slug of a partner walk is fixed once it has been published, because printed QR codes use it.");
  }
}

async function lockCmsPlace(tx: CmsTransaction, placeId: number) {
  const [place] = await tx
    .select({
      id: placesTable.id,
      cityId: placesTable.cityId,
      partnerId: placesTable.partnerId,
      slug: placesTable.slug,
      publicationStatus: placesTable.publicationStatus,
    })
    .from(placesTable)
    .where(eq(placesTable.id, placeId))
    .for("update")
    .limit(1);
  if (!place) throw new CmsContentNotFoundError("Place");
  return place;
}

async function lockCmsTour(tx: CmsTransaction, tourId: number) {
  const [tour] = await tx
    .select({
      id: toursTable.id,
      slug: toursTable.slug,
      cityId: toursTable.cityId,
      partnerId: toursTable.partnerId,
      publicationStatus: toursTable.publicationStatus,
    })
    .from(toursTable)
    .where(eq(toursTable.id, tourId))
    .for("update")
    .limit(1);
  if (!tour) throw new CmsContentNotFoundError("Tour");
  return tour;
}

async function assertStoredTourCanBePublished(
  tx: CmsTransaction,
  tourId: number,
) {
  const tour = await lockCmsTour(tx, tourId);
  const stops = await tx
    .select({ placeId: tourStopsTable.placeId })
    .from(tourStopsTable)
    .where(eq(tourStopsTable.tourId, tourId));
  await assertTourRelations(tx, {
    cityId: tour.cityId,
    publicationStatus: "published",
    stops,
  });
}

async function assertPlaceCanBeArchived(
  tx: CmsTransaction,
  placeId: number,
) {
  await lockCmsPlace(tx, placeId);
  const [publishedTour] = await tx
    .select({ slug: toursTable.slug })
    .from(tourStopsTable)
    .innerJoin(toursTable, eq(tourStopsTable.tourId, toursTable.id))
    .where(
      and(
        eq(tourStopsTable.placeId, placeId),
        eq(toursTable.publicationStatus, "published"),
      ),
    )
    .limit(1);
  if (publishedTour) {
    throw new CmsContentIntegrityError(
      PUBLISHED_TOUR_PLACE_ARCHIVE_ERROR,
    );
  }
}

export async function approveAndPublishCmsContent(
  entity: "city" | "place" | "tour",
  id: number,
  actorId: string,
) {
  return getDb().transaction(async (tx) => {
    const current = await lockCmsEntity(tx, entity, id);
    if (current.publicationStatus !== "in_review") {
      throw new CmsContentIntegrityError(
        "Only content waiting for review can be approved and published.",
      );
    }
    await assertStoredLocalizationExists(tx, entity, id);
    if (entity === "tour") await assertStoredTourCanBePublished(tx, id);
    if (entity === "place") {
      await assertPlaceHasValidRequiredSource(tx, id);
      await publishPlaceRevision(tx, id, actorId);
    }
    const table = entity === "city" ? citiesTable : entity === "place" ? placesTable : toursTable;
    const now = new Date();
    const [record] = await tx
      .update(table)
      .set({ publicationStatus: "published", updatedByUserId: actorId, updatedAt: now })
      .where(eq(table.id, id))
      .returning();
    if (!record) throw new CmsContentNotFoundError(entity);
    await tx.insert(contentWorkflowEventsTable).values([
      {
        entityType: entity,
        entityId: id,
        action: "approved",
        fromStatus: "in_review",
        toStatus: "approved",
        actorUserId: actorId,
        createdAt: now,
      },
      {
        entityType: entity,
        entityId: id,
        action: "published",
        fromStatus: "approved",
        toStatus: "published",
        actorUserId: actorId,
        createdAt: now,
      },
    ]);
    return record;
  });
}

async function assertPlaceWithLiveRevisionCannotChangeIdentity(
  tx: CmsTransaction,
  placeId: number,
  field: "city" | "slug",
) {
  const [revision] = await tx
    .select({ id: placeRevisionsTable.id })
    .from(placeRevisionsTable)
    .where(
      and(
        eq(placeRevisionsTable.placeId, placeId),
        eq(placeRevisionsTable.isCurrent, true),
      ),
    )
    .limit(1);
  if (revision) {
    throw new CmsContentIntegrityError(
      field === "city"
        ? "Archive this published place before moving it to another city."
        : "Archive this published place before changing its slug.",
    );
  }
}

async function publishPlaceRevision(
  tx: CmsTransaction,
  placeId: number,
  actorUserId: string,
) {
  const [place] = await tx
    .select()
    .from(placesTable)
    .where(eq(placesTable.id, placeId))
    .for("update")
    .limit(1);
  if (!place) throw new CmsContentNotFoundError("Place");
  if (place.status === "seasonal") {
    const [city] = await tx.select({ timezone: citiesTable.timezone }).from(citiesTable)
      .where(eq(citiesTable.id, place.cityId)).limit(1);
    const season = parseSeasonalWindow(place.season);
    if (!localSeasonDate(city?.timezone, new Date()) || !season ||
        !Object.keys(season.weeklyHours ?? {}).length && !Object.keys(season.dateHours ?? {}).length) {
      throw new CmsContentIntegrityError("Seasonal publication requires valid opening hours and a destination time zone.");
    }
  }
  const [localizations, latestRevision] = await Promise.all([
    tx
      .select()
      .from(placeLocalizationsTable)
      .where(eq(placeLocalizationsTable.placeId, placeId))
      .orderBy(asc(placeLocalizationsTable.locale)),
    tx
      .select({ revisionNumber: placeRevisionsTable.revisionNumber })
      .from(placeRevisionsTable)
      .where(eq(placeRevisionsTable.placeId, placeId))
      .orderBy(desc(placeRevisionsTable.revisionNumber))
      .limit(1)
      .then((rows) => rows[0]),
  ]);
  if (localizations.length === 0) {
    throw new CmsContentIntegrityError(
      "Published content requires at least one authored localization.",
    );
  }
  await tx
    .update(placeRevisionsTable)
    .set({ isCurrent: false })
    .where(
      and(
        eq(placeRevisionsTable.placeId, placeId),
        eq(placeRevisionsTable.isCurrent, true),
      ),
    );
  const revisionLocalizations: PlaceRevisionLocalization[] = [];
  for (const localization of localizations) {
    if (!isLocale(localization.locale)) continue;
    revisionLocalizations.push({
      locale: localization.locale,
      name: localization.name,
      shortDescription: localization.shortDescription,
      ...(localization.description ? { description: localization.description } : {}),
      ...(localization.story ? { story: localization.story } : {}),
      ...(localization.narrationScript ? { narrationScript: localization.narrationScript } : {}),
      ...(localization.visitNotes ? { visitNotes: localization.visitNotes } : {}),
      facts: localization.facts,
    });
  }
  const snapshot: PlaceRevisionSnapshot = {
    category: place.category,
    latitude: place.latitude,
    longitude: place.longitude,
    durationMinutes: place.durationMinutes,
    environment: place.environment,
    pricing: place.pricing,
    ...(place.status ? { status: place.status } : {}),
    ...(place.statusVerifiedAt ? { statusVerifiedAt: place.statusVerifiedAt } : {}),
    ...(place.visitNoteVerifiedAt ? { visitNoteVerifiedAt: place.visitNoteVerifiedAt } : {}),
    ...(place.visitNoteValidUntil ? { visitNoteValidUntil: place.visitNoteValidUntil } : {}),
    ...(place.season ? { season: place.season } : {}),
    ...(place.image ? { image: place.image } : {}),
    ...(place.practicalInfo ? { practicalInfo: place.practicalInfo } : {}),
    ...(place.practicalInfoVerifiedAt ? { practicalInfoVerifiedAt: place.practicalInfoVerifiedAt } : {}),
    ...(place.mustSee ? { mustSee: true } : {}),
    ...(place.practicalKind ? { practicalKind: place.practicalKind } : {}),
    tagSlugs: place.tags,
    localizations: revisionLocalizations,
  };
  await tx.insert(placeRevisionsTable).values({
    placeId,
    revisionNumber: (latestRevision?.revisionNumber ?? 0) + 1,
    snapshot,
    isCurrent: true,
    publishedByUserId: actorUserId,
    publishedAt: new Date(),
  });
}

async function lockCmsEntity(
  tx: CmsTransaction,
  entity: "city" | "place" | "tour",
  id: number,
) {
  const table = entity === "city" ? citiesTable : entity === "place" ? placesTable : toursTable;
  const [record] = await tx
    .select({ id: table.id, publicationStatus: table.publicationStatus })
    .from(table)
    .where(eq(table.id, id))
    .for("update")
    .limit(1);
  if (!record) throw new CmsContentNotFoundError(entity);
  return record;
}

async function assertStoredLocalizationExists(
  tx: CmsTransaction,
  entity: "city" | "place" | "tour",
  id: number,
) {
  const table = entity === "city"
    ? cityLocalizationsTable
    : entity === "place"
      ? placeLocalizationsTable
      : tourLocalizationsTable;
  const idColumn = entity === "city"
    ? cityLocalizationsTable.cityId
    : entity === "place"
      ? placeLocalizationsTable.placeId
      : tourLocalizationsTable.tourId;
  const [localization] = await tx
    .select({ id: table.id })
    .from(table)
    .where(eq(idColumn, id))
    .limit(1);
  if (!localization) {
    throw new CmsContentIntegrityError(
      "Published content requires at least one authored localization.",
    );
  }
}

async function assertPlaceHasValidRequiredSource(
  tx: CmsTransaction,
  placeId: number,
) {
  const sources = await tx
    .select({
      required: placeSourcesTable.required,
      verifiedAt: contentSourcesTable.verifiedAt,
      validUntil: contentSourcesTable.validUntil,
    })
    .from(placeSourcesTable)
    .innerJoin(contentSourcesTable, eq(placeSourcesTable.sourceId, contentSourcesTable.id))
    .where(eq(placeSourcesTable.placeId, placeId));
  const required = sources.filter((source) => source.required);
  if (required.length === 0) {
    throw new CmsContentIntegrityError(
      "Publishing a place requires at least one required canonical source.",
    );
  }
  if (required.some((source) => !isRequiredSourceValid(source))) {
    throw new CmsContentIntegrityError(
      "Publishing is blocked because a required source is invalid or expired.",
    );
  }
}

function invalidatedStatus(status: PublicationStatus): PublicationStatus {
  return status === "approved" || status === "published" ? "draft" : status;
}

async function recordMaterialEditIfNeeded(
  tx: CmsTransaction,
  entityType: "city" | "place" | "tour",
  entityId: number,
  fromStatus: PublicationStatus,
  toStatus: PublicationStatus,
  actorUserId: string,
  createdAt: Date,
) {
  if (fromStatus === toStatus) return;
  await tx.insert(contentWorkflowEventsTable).values({
    entityType,
    entityId,
    action: "returned_to_draft",
    fromStatus,
    toStatus,
    actorUserId,
    createdAt,
  });
}

async function assertPlaceMovePreservesTourCities(
  tx: CmsTransaction,
  placeId: number,
  targetCityId: number,
) {
  const tourCities = await tx
    .select({ cityId: toursTable.cityId })
    .from(tourStopsTable)
    .innerJoin(toursTable, eq(tourStopsTable.tourId, toursTable.id))
    .where(eq(tourStopsTable.placeId, placeId));
  if (
    hasCrossCityTourReference(
      targetCityId,
      tourCities.map(({ cityId }) => cityId),
    )
  ) {
    throw new CmsContentIntegrityError(CROSS_CITY_PLACE_MOVE_ERROR);
  }
}

async function savePlaceLocalizations(
  tx: Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0],
  placeId: number,
  input: PlaceInput,
  actorId: string,
  now: Date,
) {
  for (const localization of input.localizations) {
    await tx
      .insert(placeLocalizationsTable)
      .values({
        placeId,
        locale: localization.locale,
        name: localization.name,
        shortDescription: localization.shortDescription,
        description: localization.description,
        story: localization.story,
        narrationScript: localization.narrationScript,
        visitNotes: localization.visitNotes,
        facts: [...localization.facts],
        createdByUserId: actorId,
        updatedByUserId: actorId,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [placeLocalizationsTable.placeId, placeLocalizationsTable.locale],
        set: {
          name: localization.name,
          shortDescription: localization.shortDescription,
          description: localization.description,
          story: localization.story,
          narrationScript: localization.narrationScript,
          visitNotes: localization.visitNotes,
          facts: [...localization.facts],
          updatedByUserId: actorId,
          updatedAt: now,
        },
      });
  }
}

async function replacePlaceTags(
  tx: Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0],
  placeId: number,
  tagSlugs: readonly string[],
) {
  await tx
    .delete(placeContentTagsTable)
    .where(eq(placeContentTagsTable.placeId, placeId));
  if (tagSlugs.length === 0) return;
  for (const slug of tagSlugs) {
    await tx
      .insert(contentTagsTable)
      .values({ slug, label: formatTagLabel(slug) })
      .onConflictDoNothing({ target: contentTagsTable.slug });
  }
  const tags = await tx
    .select({ id: contentTagsTable.id })
    .from(contentTagsTable)
    .where(inArray(contentTagsTable.slug, [...tagSlugs]));
  await tx.insert(placeContentTagsTable).values(
    tags.map(({ id: tagId }) => ({ placeId, tagId })),
  );
}

async function saveTourChildren(
  tx: Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0],
  tourId: number,
  input: TourInput,
  actorId: string,
  now: Date,
) {
  for (const localization of input.localizations) {
    await tx
      .insert(tourLocalizationsTable)
      .values({
        tourId,
        ...localization,
        createdByUserId: actorId,
        updatedByUserId: actorId,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [tourLocalizationsTable.tourId, tourLocalizationsTable.locale],
        set: {
          title: localization.title,
          shortDescription: localization.shortDescription,
          description: localization.description,
          updatedByUserId: actorId,
          updatedAt: now,
        },
      });
  }
  await tx.delete(tourStopsTable).where(eq(tourStopsTable.tourId, tourId));
  if (input.stops.length > 0) {
    await tx.insert(tourStopsTable).values(
      input.stops.map((stop) => ({ tourId, ...stop })),
    );
  }
}

function formatTagLabel(slug: string): string {
  return slug
    .split("-")
    .map((part) => `${part[0]?.toUpperCase() ?? ""}${part.slice(1)}`)
    .join(" ");
}
