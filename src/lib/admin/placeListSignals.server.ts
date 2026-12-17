import "server-only";

import { inArray } from "drizzle-orm";

import { getDb } from "@/db/client";
import { placeMediaTable, placeSourcesTable } from "@/db/schema";

/** Which of the given (already scope-filtered) places have media and sources attached. */
export async function getPlaceListSignals(placeIds: readonly number[]) {
  if (placeIds.length === 0) return { withMedia: new Set<number>(), withSource: new Set<number>() };
  const db = getDb();
  const [media, sources] = await Promise.all([
    db.selectDistinct({ placeId: placeMediaTable.placeId }).from(placeMediaTable).where(inArray(placeMediaTable.placeId, [...placeIds])),
    db.selectDistinct({ placeId: placeSourcesTable.placeId }).from(placeSourcesTable).where(inArray(placeSourcesTable.placeId, [...placeIds])),
  ]);
  return {
    withMedia: new Set(media.map(({ placeId }) => placeId)),
    withSource: new Set(sources.map(({ placeId }) => placeId)),
  };
}
