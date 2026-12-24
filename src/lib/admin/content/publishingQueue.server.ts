import "server-only";

import { and, inArray, sql, type SQL } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";

import { getDb } from "@/db/client";
import { citiesTable, partnersTable, placesTable, toursTable } from "@/db/schema";
import { requireAdminCapability } from "@/lib/admin/authorization.server";
import { hasActiveStaffCapability, hasCityCapability, type StaffAccess } from "@/lib/admin/permissions";

export type PublishingEntity = "city" | "place" | "tour" | "partner";
export type PublishingQueueItem = {
  entity: PublishingEntity;
  id: number;
  cityId: number;
  slug: string;
  cityName: string;
  updatedAt: Date;
  publicationStatus: "draft" | "in_review" | "approved";
};
export const PUBLISHING_QUEUE_LIMIT = 100;
const capabilities = { city: "cities:view", place: "places:view", tour: "tours:view", partner: "partners:view" } as const;

type QueueScope = Readonly<{ cityIds: readonly number[] | null; entities: readonly PublishingEntity[] }>;

/** Unpublished work is never an assertion that publishing checks passed. */
export function publishingQueuePredicate(
  scope: QueueScope,
  entity: PublishingEntity,
  cityColumn: AnyPgColumn,
  statusColumn: AnyPgColumn,
): SQL {
  if (!scope.entities.includes(entity) || scope.cityIds?.length === 0) return sql`false`;
  return and(
    inArray(statusColumn, ["draft", "in_review", "approved"]),
    scope.cityIds === null ? undefined : inArray(cityColumn, [...scope.cityIds]),
  )!;
}

export async function listPublishingCandidates(scope: QueueScope): Promise<PublishingQueueItem[]> {
  if (scope.entities.length === 0 || scope.cityIds?.length === 0) return [];
  const cityPredicate = publishingQueuePredicate(scope, "city", citiesTable.id, citiesTable.publicationStatus);
  const placePredicate = publishingQueuePredicate(scope, "place", placesTable.cityId, placesTable.publicationStatus);
  const tourPredicate = publishingQueuePredicate(scope, "tour", toursTable.cityId, toursTable.publicationStatus);
  const partnerPredicate = publishingQueuePredicate(scope, "partner", partnersTable.cityId, partnersTable.publicationStatus);
  const result = await getDb().execute<PublishingQueueItem>(sql`
    select 'city' as entity, id, id as "cityId", slug, name as "cityName", updated_at as "updatedAt", publication_status as "publicationStatus"
    from ${citiesTable} where ${cityPredicate}
    union all
    select 'place' as entity, places.id, places.city_id as "cityId", places.slug, cities.name as "cityName", places.updated_at as "updatedAt", places.publication_status as "publicationStatus"
    from ${placesTable} join ${citiesTable} on cities.id = places.city_id
    where ${placePredicate}
    union all
    select 'tour' as entity, tours.id, tours.city_id as "cityId", tours.slug, cities.name as "cityName", tours.updated_at as "updatedAt", tours.publication_status as "publicationStatus"
    from ${toursTable} join ${citiesTable} on cities.id = tours.city_id
    where ${tourPredicate}
    union all
    select 'partner' as entity, partners.id, partners.city_id as "cityId", partners.slug, cities.name as "cityName", partners.updated_at as "updatedAt", partners.publication_status as "publicationStatus"
    from ${partnersTable} join ${citiesTable} on cities.id = partners.city_id
    where ${partnerPredicate}
    order by "updatedAt" asc, entity asc, id asc
    limit ${PUBLISHING_QUEUE_LIMIT + 1}
  `);
  return result.rows.map(row => ({ ...row, updatedAt: new Date(row.updatedAt) }));
}

export async function listAuthorizedPublishingQueue() {
  const { staff } = await requireAdminCapability("publishing:review");
  const entities = (Object.keys(capabilities) as PublishingEntity[])
    .filter(entity => hasActiveStaffCapability(staff, capabilities[entity]));
  const cityIds = staff.role === "super_admin" || staff.globalAccess ? null : staff.cityIds;
  const rows = await listPublishingCandidates({ cityIds, entities });
  // Defense in depth: never return a row outside the current server-derived scope.
  const authorized = rows.filter(row => entities.includes(row.entity) &&
    hasCityCapability(staff, row.cityId, capabilities[row.entity]));
  return { items: authorized.slice(0, PUBLISHING_QUEUE_LIMIT), hasMore: authorized.length > PUBLISHING_QUEUE_LIMIT };
}

/**
 * How many records wait for review (`in_review`) in `staff`'s cities, for the
 * Publishing nav badge. Null when the role cannot review. Caller passes staff
 * already resolved on the server.
 */
export async function countAwaitingReview(staff: StaffAccess): Promise<number | null> {
  if (!hasActiveStaffCapability(staff, "publishing:review")) return null;
  const entities = (Object.keys(capabilities) as PublishingEntity[])
    .filter(entity => hasActiveStaffCapability(staff, capabilities[entity]));
  const cityIds = staff.role === "super_admin" || staff.globalAccess ? null : staff.cityIds;
  if (entities.length === 0 || cityIds?.length === 0) return 0;
  const scoped = (entity: PublishingEntity, cityColumn: AnyPgColumn, statusColumn: AnyPgColumn): SQL =>
    !entities.includes(entity)
      ? sql`false`
      : and(sql`${statusColumn} = 'in_review'`, cityIds === null ? undefined : inArray(cityColumn, [...cityIds]))!;
  const result = await getDb().execute<{ count: string | number }>(sql`
    select
      (select count(*) from ${citiesTable} where ${scoped("city", citiesTable.id, citiesTable.publicationStatus)})
      + (select count(*) from ${placesTable} where ${scoped("place", placesTable.cityId, placesTable.publicationStatus)})
      + (select count(*) from ${toursTable} where ${scoped("tour", toursTable.cityId, toursTable.publicationStatus)})
      + (select count(*) from ${partnersTable} where ${scoped("partner", partnersTable.cityId, partnersTable.publicationStatus)})
      as count
  `);
  return Number(result.rows[0]?.count ?? 0);
}
