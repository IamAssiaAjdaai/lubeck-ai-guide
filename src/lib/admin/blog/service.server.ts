import "server-only";

import { and, desc, eq, isNull, ne, sql } from "drizzle-orm";

import { blogPostsTable } from "@/db/blogSchema";
import { mediaAssetRightsTable, mediaAssetsTable } from "@/db/schema";
import { isMediaRightsCleared } from "@/lib/media/rights";
import { getDb } from "@/db/client";
import { requireAdminCapability } from "@/lib/admin/authorization.server";
import { hasActiveStaffCapability } from "@/lib/admin/permissions";
import { BLOG_LIMITS, isBlogLocale, isBlogSlug, type BlogLocale, type BlogStatus } from "@/lib/blog/blog";

import { getBlogTransitionCapability } from "./workflow";

export class BlogAdminError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BlogAdminError";
  }
}

export type AdminBlogPost = typeof blogPostsTable.$inferSelect;

export type BlogEditorInput = Readonly<{
  slug: string;
  locale: BlogLocale;
  title: string;
  summary: string;
  body: string;
  /** Media library image used as cover; needs alt text. */
  coverMediaAssetId?: number;
  coverAlt?: string;
  /** Existing post (other language) this one is a translation of. */
  translationOf?: string;
}>;

export function parseBlogEditorForm(formData: FormData): BlogEditorInput {
  const text = (key: string) => {
    const value = formData.get(key);
    return typeof value === "string" ? value.trim() : "";
  };
  const slug = text("slug");
  const locale = text("locale");
  if (!isBlogSlug(slug)) throw new BlogAdminError("The URL name may only use lowercase letters, digits and single hyphens.");
  if (!isBlogLocale(locale)) throw new BlogAdminError("Choose German or English.");
  for (const key of ["title", "summary", "body"] as const) {
    const value = text(key);
    if (!value) throw new BlogAdminError(`${key[0]!.toUpperCase()}${key.slice(1)} is required.`);
    if (value.length > BLOG_LIMITS[key]) throw new BlogAdminError(`${key[0]!.toUpperCase()}${key.slice(1)} is longer than ${BLOG_LIMITS[key]} characters.`);
  }
  const translationOf = text("translationOf");
  const rawCover = text("coverMediaAssetId");
  const coverAlt = text("coverAlt");
  let cover: Pick<BlogEditorInput, "coverMediaAssetId" | "coverAlt"> = {};
  if (rawCover) {
    const id = Number(rawCover);
    if (!Number.isInteger(id) || id <= 0) throw new BlogAdminError("Choose a cover image from the list.");
    if (!coverAlt) throw new BlogAdminError("A cover image needs a short description (alt text).");
    if (coverAlt.length > BLOG_LIMITS.coverAlt) throw new BlogAdminError(`Cover description is longer than ${BLOG_LIMITS.coverAlt} characters.`);
    cover = { coverMediaAssetId: id, coverAlt };
  }
  return { slug, locale, title: text("title"), summary: text("summary"), body: text("body"), ...cover, ...(translationOf ? { translationOf } : {}) };
}

export type CoverCandidate = Readonly<{ id: number; label: string }>;

const eligibleImage = () => and(
  eq(mediaAssetsTable.kind, "image"),
  eq(mediaAssetsTable.sourceType, "upload"),
  eq(mediaAssetsTable.approvalStatus, "approved"),
  eq(mediaAssetsTable.accessLevel, "public"),
  isNull(mediaAssetsTable.archivedAt),
);

/** Approved public images whose rights are verified: the only ones a post may use. */
export async function listCoverCandidates(): Promise<readonly CoverCandidate[]> {
  await requireAdminCapability("marketing:view");
  const rows = await getDb().select({ asset: mediaAssetsTable, rights: mediaAssetRightsTable })
    .from(mediaAssetsTable)
    .leftJoin(mediaAssetRightsTable, eq(mediaAssetRightsTable.mediaAssetId, mediaAssetsTable.id))
    .where(eligibleImage())
    .orderBy(desc(mediaAssetsTable.createdAt));
  return rows.filter(({ rights }) => isMediaRightsCleared(rights))
    .map(({ asset }) => ({ id: asset.id, label: asset.originalFilename }));
}

async function assertCoverAllowed(id: number | undefined): Promise<void> {
  if (id === undefined) return;
  const [row] = await getDb().select({ asset: mediaAssetsTable, rights: mediaAssetRightsTable })
    .from(mediaAssetsTable)
    .leftJoin(mediaAssetRightsTable, eq(mediaAssetRightsTable.mediaAssetId, mediaAssetsTable.id))
    .where(and(eq(mediaAssetsTable.id, id), eligibleImage()))
    .limit(1);
  if (!row) throw new BlogAdminError("The cover must be an approved, public image from the media library.");
  if (!isMediaRightsCleared(row.rights)) throw new BlogAdminError("The cover image has no verified usage rights yet. Verify them in Media first.");
}

export async function getBlogAdminAccess() {
  const context = await requireAdminCapability("marketing:view");
  return {
    canManage: hasActiveStaffCapability(context.staff, "marketing:manage"),
    canReview: hasActiveStaffCapability(context.staff, "publishing:review"),
    canPublish: hasActiveStaffCapability(context.staff, "publishing:publish"),
  };
}

export async function listBlogPostsForAdmin(): Promise<readonly AdminBlogPost[]> {
  await requireAdminCapability("marketing:view");
  return getDb().select().from(blogPostsTable).orderBy(desc(blogPostsTable.updatedAt));
}

export async function getBlogPostForAdmin(id: string): Promise<AdminBlogPost> {
  await requireAdminCapability("marketing:view");
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new BlogAdminError("Post was not found.");
  const [post] = await getDb().select().from(blogPostsTable).where(eq(blogPostsTable.id, id)).limit(1);
  if (!post) throw new BlogAdminError("Post was not found.");
  return post;
}

function isUniqueViolation(error: unknown): boolean {
  const code = (value: unknown) => (typeof value === "object" && value !== null ? (value as { code?: string }).code : undefined);
  // Drizzle wraps the driver error, keeping the Postgres code on `cause`.
  return code(error) === "23505" || code((error as { cause?: unknown } | null)?.cause) === "23505";
}

export async function createBlogPost(input: BlogEditorInput): Promise<AdminBlogPost> {
  await requireAdminCapability("marketing:manage");
  const db = getDb();
  await assertCoverAllowed(input.coverMediaAssetId);
  let groupId: string | undefined;
  if (input.translationOf) {
    const [origin] = await db.select().from(blogPostsTable).where(eq(blogPostsTable.id, input.translationOf)).limit(1);
    if (!origin) throw new BlogAdminError("The article to translate was not found.");
    if (origin.locale === input.locale) throw new BlogAdminError("A translation must use a different language.");
    const [clash] = await db.select({ id: blogPostsTable.id }).from(blogPostsTable)
      .where(and(eq(blogPostsTable.groupId, origin.groupId), eq(blogPostsTable.locale, input.locale))).limit(1);
    if (clash) throw new BlogAdminError("This article already has a version in that language.");
    groupId = origin.groupId;
  }
  try {
    const [created] = await db.insert(blogPostsTable).values({
      slug: input.slug, locale: input.locale, title: input.title, summary: input.summary, body: input.body,
      status: "draft", coverMediaAssetId: input.coverMediaAssetId ?? null, coverAlt: input.coverAlt ?? null,
      ...(groupId ? { groupId } : {}),
    }).returning();
    return created!;
  } catch (error) {
    if (isUniqueViolation(error)) throw new BlogAdminError("A post with this URL name already exists in that language.");
    throw error;
  }
}

/**
 * Saves text only. Slug, language and status never change here: a live URL must
 * stay stable, and going live is a separate step. Changing a published post
 * needs the publish right, because the change is visible at once.
 */
export async function updateBlogPost(id: string, input: BlogEditorInput): Promise<AdminBlogPost> {
  const db = getDb();
  const current = await getBlogPostForAdmin(id);
  await requireAdminCapability(current.status === "published" ? "publishing:publish" : "marketing:manage");
  if (current.status === "archived") throw new BlogAdminError("Restore an archived post to draft before editing it.");
  // An unchanged cover is kept even if its rights lapsed later; a new one must pass.
  if (input.coverMediaAssetId !== current.coverMediaAssetId) await assertCoverAllowed(input.coverMediaAssetId);
  const [updated] = await db.update(blogPostsTable)
    .set({ title: input.title, summary: input.summary, body: input.body, coverMediaAssetId: input.coverMediaAssetId ?? null, coverAlt: input.coverAlt ?? null, updatedAt: sql`now()` })
    .where(and(eq(blogPostsTable.id, id), ne(blogPostsTable.status, "archived")))
    .returning();
  if (!updated) throw new BlogAdminError("Post was not found.");
  return updated;
}

export async function changeBlogPostStatus(id: string, requested: unknown): Promise<AdminBlogPost> {
  const db = getDb();
  const current = await getBlogPostForAdmin(id);
  const to = requested as BlogStatus;
  const capability = getBlogTransitionCapability(current.status as BlogStatus, to);
  if (!capability) throw new BlogAdminError(`Cannot move a post from ${current.status} to ${String(requested)}.`);
  await requireAdminCapability(capability);
  const [updated] = await db.update(blogPostsTable)
    .set({
      status: to,
      // The first publication date is kept when a post goes live again.
      publishedAt: to === "published" ? sql`coalesce(${blogPostsTable.publishedAt}, now())` : blogPostsTable.publishedAt,
      updatedAt: sql`now()`,
    })
    .where(and(eq(blogPostsTable.id, id), eq(blogPostsTable.status, current.status)))
    .returning();
  if (!updated) throw new BlogAdminError("The post changed meanwhile. Reload and try again.");
  return updated;
}
