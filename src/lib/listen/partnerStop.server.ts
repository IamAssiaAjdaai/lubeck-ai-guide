import "server-only";

import { and, eq, isNotNull, isNull, ne, or, sql } from "drizzle-orm";

import { isCityLaunched } from "@/data/cityAvailability";
import { getDb } from "@/db/client";
import { citiesTable, partnerListenCountsTable, partnersTable, placeRevisionsTable, placesTable } from "@/db/schema";
import type { Locale } from "@/lib/i18n";

export const LISTEN_EVENTS = ["scan", "play", "complete"] as const;
export type ListenEvent = (typeof LISTEN_EVENTS)[number];
export type PartnerStop = Readonly<{ placeId: number; partnerId: number }>;

/** A published place that belongs to an active partner, or nothing. */
export async function findPartnerStop(citySlug: string, placeSlug: string): Promise<PartnerStop | undefined> {
  if (!isCityLaunched(citySlug)) return undefined;
  const [stop] = await getDb()
    .select({ placeId: placesTable.id, partnerId: partnersTable.id })
    .from(placesTable)
    .innerJoin(citiesTable, eq(placesTable.cityId, citiesTable.id))
    .innerJoin(partnersTable, eq(placesTable.partnerId, partnersTable.id))
    .leftJoin(placeRevisionsTable, and(eq(placeRevisionsTable.placeId, placesTable.id), eq(placeRevisionsTable.isCurrent, true)))
    .where(and(
      eq(citiesTable.slug, citySlug),
      eq(placesTable.slug, placeSlug),
      eq(citiesTable.publicationStatus, "published"),
      ne(placesTable.publicationStatus, "archived"),
      or(eq(placesTable.publicationStatus, "published"), isNotNull(placeRevisionsTable.id)),
      isNotNull(partnersTable.publishedProfile),
      isNull(partnersTable.endedAt),
    ))
    .limit(1);
  return stop;
}

export async function countListenEvent(
  { partnerId, placeId }: PartnerStop,
  event: ListenEvent,
  locale: Locale,
  now = new Date(),
): Promise<void> {
  const month = `${now.toISOString().slice(0, 7)}-01`;
  const table = partnerListenCountsTable;
  await getDb().insert(table).values({ partnerId, placeId, month, locale, event }).onConflictDoUpdate({
    target: [table.partnerId, table.placeId, table.month, table.locale, table.event],
    set: { count: sql`${table.count} + 1` },
  });
}
