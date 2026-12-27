import "server-only";

import { and, desc, eq, isNotNull, lte } from "drizzle-orm";

import { blogPostsTable } from "@/db/blogSchema";
import { getDb } from "@/db/client";

import { isBlogLocale, type BlogLocale, type PublicBlogPost } from "./blog";

type Row = typeof blogPostsTable.$inferSelect;

const published = () => and(
  eq(blogPostsTable.status, "published"),
  isNotNull(blogPostsTable.publishedAt),
  lte(blogPostsTable.publishedAt, new Date()),
);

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
  const alternates = await alternatesFor([...new Set(rows.map((row) => row.groupId))]);
  return rows.flatMap((row) => {
    const post = toPost(row, (alternates.get(row.groupId) ?? []).filter((other) => other.id !== row.id).map(({ locale: l, slug }) => ({ locale: l, slug })));
    return post ? [post] : [];
  });
}

export async function getPublishedPost(locale: BlogLocale, slug: string): Promise<PublicBlogPost | undefined> {
  const [row] = await getDb().select().from(blogPostsTable)
    .where(and(published(), eq(blogPostsTable.locale, locale), eq(blogPostsTable.slug, slug)))
    .limit(1);
  if (!row) return undefined;
  const alternates = await alternatesFor([row.groupId]);
  return toPost(row, (alternates.get(row.groupId) ?? []).filter((other) => other.id !== row.id).map(({ locale: l, slug: s }) => ({ locale: l, slug: s })));
}
