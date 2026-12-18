import "server-only";

import { and, eq, inArray, isNotNull, isNull } from "drizzle-orm";

import { getDb } from "@/db/client";
import { mediaAssetRightsTable, mediaAssetsTable, partnersTable } from "@/db/schema";
import { rowsToPublicMedia } from "@/lib/media/publicMedia.server";
import type { PublicPartner, PublicPartnerLogo } from "@/lib/partners/types";

/**
 * Branding of active partners by id, from the approved profile only. Drafts,
 * never-approved partners and ended partnerships are absent.
 */
export async function loadPublicPartners(
  cityId: number,
  partnerIds: readonly (number | null)[],
): Promise<ReadonlyMap<number, PublicPartner>> {
  const ids = [...new Set(partnerIds.filter((id): id is number => id !== null))];
  if (ids.length === 0) return new Map();
  const db = getDb();
  const rows = await db
    .select({ id: partnersTable.id, slug: partnersTable.slug, profile: partnersTable.publishedProfile })
    .from(partnersTable)
    .where(and(
      inArray(partnersTable.id, ids),
      eq(partnersTable.cityId, cityId),
      isNotNull(partnersTable.publishedProfile),
      isNull(partnersTable.endedAt),
    ));
  const logoIds = rows.flatMap(({ profile }) => profile?.logoMediaAssetId ?? []);
  const assets = logoIds.length === 0 ? [] : await db
    .select({ asset: mediaAssetsTable, rights: mediaAssetRightsTable })
    .from(mediaAssetsTable)
    .leftJoin(mediaAssetRightsTable, eq(mediaAssetRightsTable.mediaAssetId, mediaAssetsTable.id))
    .where(and(
      inArray(mediaAssetsTable.id, logoIds),
      eq(mediaAssetsTable.cityId, cityId),
      eq(mediaAssetsTable.kind, "image"),
      eq(mediaAssetsTable.approvalStatus, "approved"),
      eq(mediaAssetsTable.accessLevel, "public"),
    ));
  const logos = new Map<number, PublicPartnerLogo>();
  for (const { asset, rights } of assets) {
    const [media] = rowsToPublicMedia([{ attachment: { purpose: "thumbnail", position: 0, locale: "" }, asset, rights }]);
    if (!media) continue;
    logos.set(asset.id, {
      url: media.url,
      ...(media.width ? { width: media.width } : {}),
      ...(media.height ? { height: media.height } : {}),
      ...(media.attribution ? { attribution: media.attribution } : {}),
    });
  }
  return new Map(rows.flatMap(({ id, slug, profile }) => {
    if (!profile) return [];
    const logo = profile.logoMediaAssetId ? logos.get(profile.logoMediaAssetId) : undefined;
    // Listed one by one so a new internal field can never become public by accident.
    const partner: PublicPartner = {
      slug,
      type: profile.type,
      name: profile.name,
      ...(logo ? { logo } : {}),
      ...(profile.contact ? { contact: profile.contact } : {}),
    };
    return [[id, partner] as const];
  }));
}
