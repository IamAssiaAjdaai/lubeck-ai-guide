import "server-only";

import { and, desc, eq, inArray, isNotNull, isNull, lte } from "drizzle-orm";

import { blogPostsTable } from "@/db/blogSchema";
import { getDb } from "@/db/client";
import { mediaAssetRightsTable, mediaAssetsTable } from "@/db/schema";
import { isMediaRightsCleared } from "@/lib/media/rights";
import { applicationMediaPath } from "@/lib/media/publicMedia.server";

import { isBlogLocale, type BlogLocale, type PublicBlogCover, type PublicBlogPost } from "./blog";

type Row = typeof blogPostsTable.$inferSelect;

const published = () => and(
  eq(blogPostsTable.status, "published"),
  isNotNull(blogPostsTable.publishedAt),
  lte(blogPostsTable.publishedAt, new Date()),
);

/**
 * Covers that may be shown: an approved, public, uploaded image that is not
 * archived and whose rights are verified. Anything else is silently left out.
 */
async function coversFor(rows: readonly Row[]): Promise<Map<number, PublicBlogCover>> {
  const ids = [...new Set(rows.flatMap((row) => (row.coverMediaAssetId ? [row.coverMediaAssetId] : [])))];
  const covers = new Map<number, PublicBlogCover>();
  if (ids.length === 0) return covers;
  const assets = await getDb()
    .select({ asset: mediaAssetsTable, rights: mediaAssetRightsTable })
    .from(mediaAssetsTable)
    .leftJoin(mediaAssetRightsTable, eq(mediaAssetRightsTable.mediaAssetId, mediaAssetsTable.id))
    .where(and(
      inArray(mediaAssetsTable.id, ids),
      eq(mediaAssetsTable.kind, "image"),
      eq(mediaAssetsTable.sourceType, "upload"),
      eq(mediaAssetsTable.approvalStatus, "approved"),
      eq(mediaAssetsTable.accessLevel, "public"),
      isNull(mediaAssetsTable.archivedAt),
    ));
  for (const { asset, rights } of assets) {
    if (!isMediaRightsCleared(rights)) continue;
    const credit = rights?.attributionRequired ? rights.attributionText?.trim() : undefined;
    covers.set(asset.id, {
      path: applicationMediaPath(asset.assetKey),
      alt: "",
      width: asset.width,
      height: asset.height,
      ...(credit ? { credit } : {}),
    });
  }
  return covers;
}

function withCover(post: PublicBlogPost, row: Row, covers: ReadonlyMap<number, PublicBlogCover>): PublicBlogPost {
  const cover = row.coverMediaAssetId ? covers.get(row.coverMediaAssetId) : undefined;
  const alt = row.coverAlt?.trim();
  return cover && alt ? { ...post, cover: { ...cover, alt } } : post;
}

function toPost(row: Row, alternates: PublicBlogPost["alternates"]): PublicBlogPost | undefined {
  if (!isBlogLocale(row.locale) || !row.publishedAt) return undefined;
  return {
    slug: row.slug, locale: row.locale, title: row.title, summary: row.summary,
    body: row.body, publishedAt: row.publishedAt, alternates,
  };
}

async function alternatesFor(groups: readonly string[]): Promise<Map<string, { locale: BlogLocale; slug: string; id: string }[]>> {
  const map = new Map<string, { locale: BlogLocale; slug: string; id: string }[]>();
  if (groups.length === 0) return map;
  const rows = await getDb().select().from(blogPostsTable).where(published());
  for (const row of rows) {
    if (!groups.includes(row.groupId) || !isBlogLocale(row.locale)) continue;
    map.set(row.groupId, [...(map.get(row.groupId) ?? []), { locale: row.locale, slug: row.slug, id: row.id }]);
  }
  return map;
}

/** Published posts in one language, newest first. Drafts and archived posts never appear. */
export async function listPublishedPosts(locale: BlogLocale): Promise<readonly PublicBlogPost[]> {
  const rows = await getDb().select().from(blogPostsTable)
    .where(and(published(), eq(blogPostsTable.locale, locale)))
    .orderBy(desc(blogPostsTable.publishedAt));
  const [alternates, covers] = await Promise.all([alternatesFor([...new Set(rows.map((row) => row.groupId))]), coversFor(rows)]);
  return rows.flatMap((row) => {
    const post = toPost(row, (alternates.get(row.groupId) ?? []).filter((other) => other.id !== row.id).map(({ locale: l, slug }) => ({ locale: l, slug })));
    return post ? [withCover(post, row, covers)] : [];
  });
}

export async function getPublishedPost(locale: BlogLocale, slug: string): Promise<PublicBlogPost | undefined> {
  const [row] = await getDb().select().from(blogPostsTable)
    .where(and(published(), eq(blogPostsTable.locale, locale), eq(blogPostsTable.slug, slug)))
    .limit(1);
  if (!row) return undefined;
  const [alternates, covers] = await Promise.all([alternatesFor([row.groupId]), coversFor([row])]);
  const post = toPost(row, (alternates.get(row.groupId) ?? []).filter((other) => other.id !== row.id).map(({ locale: l, slug: s }) => ({ locale: l, slug: s })));
  return post ? withCover(post, row, covers) : undefined;
}
