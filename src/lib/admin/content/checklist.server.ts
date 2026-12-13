import "server-only";

import { and, count, eq } from "drizzle-orm";

import { getDb } from "@/db/client";
import {
  mediaAssetRightsTable,
  mediaAssetsTable,
  placeLocalizationsTable,
  placeMediaTable,
  placeSourcesTable,
  tourLocalizationsTable,
  tourMediaTable,
  tourStopsTable,
} from "@/db/schema";
import { placeChecklist, tourChecklist, type Checklist, type ChecklistImage } from "@/lib/admin/content/checklist";
import { isMediaRightsCleared } from "@/lib/media/rights";

type ImageRow = Readonly<{
  asset: typeof mediaAssetsTable.$inferSelect;
  rights: typeof mediaAssetRightsTable.$inferSelect | null;
}>;

function toImages(rows: readonly ImageRow[]): ChecklistImage[] {
  const seen = new Set<number>();
  return rows
    .filter(({ asset }) => asset.kind === "image" && asset.archivedAt === null && !seen.has(asset.id) && seen.add(asset.id))
    .map(({ asset, rights }) => ({
      approved: asset.approvalStatus === "approved",
      rightsVerified: isMediaRightsCleared(rights),
      width: asset.width,
      height: asset.height,
      filename: asset.originalFilename,
    }));
}

/** Callers must already have authorized access to the place. */
export async function loadPlaceChecklist(placeId: number): Promise<Checklist> {
  const db = getDb();
  const [localizations, [sources], images] = await Promise.all([
    db.select().from(placeLocalizationsTable).where(eq(placeLocalizationsTable.placeId, placeId)),
    db.select({ value: count() }).from(placeSourcesTable).where(eq(placeSourcesTable.placeId, placeId)),
    db.select({ asset: mediaAssetsTable, rights: mediaAssetRightsTable })
      .from(placeMediaTable)
      .innerJoin(mediaAssetsTable, eq(placeMediaTable.mediaAssetId, mediaAssetsTable.id))
      .leftJoin(mediaAssetRightsTable, eq(mediaAssetRightsTable.mediaAssetId, mediaAssetsTable.id))
      .where(and(eq(placeMediaTable.placeId, placeId), eq(mediaAssetsTable.kind, "image"))),
  ]);
  return placeChecklist({ localizations, sourceCount: Number(sources?.value ?? 0), images: toImages(images) });
}

/** Callers must already have authorized access to the walk. */
export async function loadTourChecklist(tourId: number): Promise<Checklist> {
  const db = getDb();
  const [localizations, [stops], images] = await Promise.all([
    db.select().from(tourLocalizationsTable).where(eq(tourLocalizationsTable.tourId, tourId)),
    db.select({ value: count() }).from(tourStopsTable).where(eq(tourStopsTable.tourId, tourId)),
    db.select({ asset: mediaAssetsTable, rights: mediaAssetRightsTable })
      .from(tourMediaTable)
      .innerJoin(mediaAssetsTable, eq(tourMediaTable.mediaAssetId, mediaAssetsTable.id))
      .leftJoin(mediaAssetRightsTable, eq(mediaAssetRightsTable.mediaAssetId, mediaAssetsTable.id))
      .where(and(eq(tourMediaTable.tourId, tourId), eq(mediaAssetsTable.kind, "image"))),
  ]);
  return tourChecklist({ localizations, stopCount: Number(stops?.value ?? 0), images: toImages(images) });
}
