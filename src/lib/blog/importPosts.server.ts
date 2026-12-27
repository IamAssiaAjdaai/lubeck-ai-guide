import "server-only";

import { createHash } from "node:crypto";

import { sql } from "drizzle-orm";

import { blogPostsTable } from "@/db/blogSchema";
import { getDb } from "@/db/client";

import { validateBlogPostInput, type BlogPostInput } from "./blog";

function groupIdFor(group: string): string {
  const hex = createHash("sha256").update(`citywalk-blog-group:${group}`).digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

export function parseBlogManifest(value: unknown): readonly BlogPostInput[] {
  const posts = typeof value === "object" && value !== null ? (value as { posts?: unknown }).posts : undefined;
  if (!Array.isArray(posts) || posts.length === 0) throw new Error('The file must be {"posts": [...]} with at least one post.');
  const parsed = posts.map(validateBlogPostInput);
  const keys = new Set<string>();
  for (const post of parsed) {
    const key = `${post.slug}/${post.locale}`;
    if (keys.has(key)) throw new Error(`Duplicate post ${key} in the file.`);
    keys.add(key);
  }
  return parsed;
}

/**
 * Explicit, repeatable import (like city imports). Updates the text of an
 * existing slug/language; a post is public only when the file says "published".
 * The first publication date is kept when a post is imported again.
 */
export async function importBlogPosts(posts: readonly BlogPostInput[]): Promise<number> {
  await getDb().transaction(async (tx) => {
    for (const post of posts) {
      const values = {
        slug: post.slug, locale: post.locale, title: post.title, summary: post.summary, body: post.body,
        status: post.status, publishedAt: post.status === "published" ? new Date() : null,
        ...(post.group ? { groupId: groupIdFor(post.group) } : {}),
      };
      await tx.insert(blogPostsTable).values(values).onConflictDoUpdate({
        target: [blogPostsTable.slug, blogPostsTable.locale],
        set: {
          title: post.title, summary: post.summary, body: post.body, status: post.status,
          publishedAt: post.status === "published" ? sql`coalesce(${blogPostsTable.publishedAt}, now())` : null,
          ...(post.group ? { groupId: groupIdFor(post.group) } : {}),
          updatedAt: sql`now()`,
        },
      });
    }
  });
  return posts.length;
}
