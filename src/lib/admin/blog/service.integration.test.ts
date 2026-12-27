// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ granted: new Set<string>() }));
vi.mock("@/lib/admin/authorization.server", () => ({
  AdminAuthorizationError: class extends Error {},
  requireAdminCapability: async (capability: string) => {
    if (!mocks.granted.has(capability)) throw new Error(`FORBIDDEN ${capability}`);
    return { staff: { role: "super_admin", status: "active", scopes: [] } };
  },
}));
vi.mock("@/lib/admin/permissions", () => ({ hasActiveStaffCapability: () => true }));

import { blogPostsTable } from "@/db/blogSchema";
import { closeDb, getDb } from "@/db/client";
import { getPublishedPost, listPublishedPosts } from "@/lib/blog/publicBlog.server";
import { changeBlogPostStatus, createBlogPost, updateBlogPost } from "./service.server";

const base = { slug: "admin-it-post", locale: "de", title: "Titel", summary: "Kurz", body: "Text" } as const;

describe.runIf(process.env.LIFECYCLE_DB_INTEGRATION === "1")("blog admin service (#645)", () => {
  beforeEach(async () => {
    mocks.granted = new Set(["marketing:view", "marketing:manage", "publishing:review", "publishing:publish"]);
    await getDb().delete(blogPostsTable);
  });
  afterAll(() => closeDb());

  it("goes draft -> review -> published and only then is public", async () => {
    const post = await createBlogPost(base);
    expect(await getPublishedPost("de", post.slug)).toBeFalsy();
    await expect(changeBlogPostStatus(post.id, "published")).rejects.toThrow(/Cannot move/);
    await changeBlogPostStatus(post.id, "in_review");
    expect(await getPublishedPost("de", post.slug)).toBeFalsy();
    await changeBlogPostStatus(post.id, "published");
    expect((await getPublishedPost("de", post.slug))?.title).toBe("Titel");
    await changeBlogPostStatus(post.id, "archived");
    expect(await listPublishedPosts("de")).toHaveLength(0);
  });

  it("refuses publishing without the publish right", async () => {
    const post = await createBlogPost(base);
    await changeBlogPostStatus(post.id, "in_review");
    mocks.granted.delete("publishing:publish");
    await expect(changeBlogPostStatus(post.id, "published")).rejects.toThrow(/FORBIDDEN/);
  });

  it("editing a published post needs the publish right and keeps the date", async () => {
    const post = await createBlogPost(base);
    await changeBlogPostStatus(post.id, "in_review");
    const live = await changeBlogPostStatus(post.id, "published");
    mocks.granted.delete("publishing:publish");
    await expect(updateBlogPost(post.id, { ...base, title: "Neu" })).rejects.toThrow(/FORBIDDEN/);
    mocks.granted.add("publishing:publish");
    const edited = await updateBlogPost(post.id, { ...base, title: "Neu" });
    expect(edited.title).toBe("Neu");
    expect(edited.publishedAt?.getTime()).toBe(live.publishedAt?.getTime());
  });

  it("links a translation to the same article and rejects duplicates", async () => {
    const de = await createBlogPost(base);
    const en = await createBlogPost({ ...base, locale: "en", translationOf: de.id });
    expect(en.groupId).toBe(de.groupId);
    await expect(createBlogPost({ ...base, slug: "other", locale: "en", translationOf: de.id })).rejects.toThrow(/already has/);
    await expect(createBlogPost(base)).rejects.toThrow(/already exists/);
  });
});
