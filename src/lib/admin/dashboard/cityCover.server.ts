import "server-only";

import { and, eq, inArray } from "drizzle-orm";

import { getDb } from "@/db/client";
import { cityMediaTable, mediaAssetRightsTable, mediaAssetsTable } from "@/db/schema";
import { pickCityCovers } from "@/lib/admin/dashboard/cityCover";
import { hasCityCapability, type StaffAccess } from "@/lib/admin/permissions";
import { isMediaRightsCleared } from "@/lib/media/rights";
import { getMediaObjectStore } from "@/lib/media/storage/storage.server";

/**
 * Short-lived Admin preview URLs for city covers, only for cities where the
 * viewer can see media. Works for draft cities, unlike the public media route.
 */
export async function getAuthorizedCityCoverUrls(
  staff: StaffAccess,
  cityIds: readonly number[],
): Promise<Map<number, string>> {
  const allowed = cityIds.filter((id) => hasCityCapability(staff, id, "media:view"));
  if (allowed.length === 0) return new Map();
  const rows = await getDb()
    .select({ attachment: cityMediaTable, asset: mediaAssetsTable, rights: mediaAssetRightsTable })
    .from(cityMediaTable)
    .innerJoin(mediaAssetsTable, eq(cityMediaTable.mediaAssetId, mediaAssetsTable.id))
    .leftJoin(mediaAssetRightsTable, eq(mediaAssetRightsTable.mediaAssetId, mediaAssetsTable.id))
    .where(and(inArray(cityMediaTable.cityId, allowed), inArray(cityMediaTable.purpose, ["hero", "card"])));
  const covers = pickCityCovers(rows.map(({ attachment, asset, rights }) => ({
    cityId: attachment.cityId,
    purpose: attachment.purpose,
    position: attachment.position,
    locale: attachment.locale,
    assetCityId: asset.cityId,
    kind: asset.kind,
    approvalStatus: asset.approvalStatus,
    sourceType: asset.sourceType,
    objectKey: asset.objectKey,
    archived: asset.archivedAt !== null,
    rightsCleared: isMediaRightsCleared(rights),
  })));
  const store = getMediaObjectStore();
  const entries = await Promise.all([...covers].map(async ([cityId, cover]) =>
    [cityId, await store.getAdminPreviewUrl(cover.objectKey!)] as const));
  return new Map(entries);
}
