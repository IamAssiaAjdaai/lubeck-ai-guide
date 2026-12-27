import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ connection: async () => undefined }));

const { listPosts } = vi.hoisted(() => ({ listPosts: vi.fn() }));
vi.mock("@/lib/blog/publicBlog.server", () => ({ listPublishedPosts: listPosts }));

import sitemap from "@/app/sitemap";

const de = { slug: "ein-tag", locale: "de", publishedAt: new Date("2026-12-01"), alternates: [{ locale: "en", slug: "one-day" }] };
const en = { slug: "one-day", locale: "en", publishedAt: new Date("2026-12-02"), alternates: [{ locale: "de", slug: "ein-tag" }] };
const onlyEn = { slug: "only-english", locale: "en", publishedAt: new Date("2026-12-03"), alternates: [] };

describe("sitemap blog posts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listPosts.mockImplementation(async (locale: string) => (locale === "de" ? [de] : [onlyEn, en]));
  });

  it("lists the blog index and every published post", async () => {
    const urls = (await sitemap()).map((route) => route.url);
    expect(urls).toEqual(expect.arrayContaining([
      "https://getcitywalk.com/blog",
      "https://getcitywalk.com/en/blog",
      "https://getcitywalk.com/blog/ein-tag",
      "https://getcitywalk.com/en/blog/one-day",
      "https://getcitywalk.com/en/blog/only-english",
    ]));
  });

  it("adds hreflang only between versions that exist", async () => {
    const routes = await sitemap();
    expect(routes.find((route) => route.url.endsWith("/blog/ein-tag"))?.alternates?.languages).toEqual({
      de: "https://getcitywalk.com/blog/ein-tag", en: "https://getcitywalk.com/en/blog/one-day",
    });
    expect(routes.find((route) => route.url.endsWith("/only-english"))?.alternates).toBeUndefined();
  });

  it("keeps the rest of the sitemap when blog content fails to load", async () => {
    listPosts.mockRejectedValue(new Error("database unavailable"));
    const urls = (await sitemap()).map((route) => route.url);
    expect(urls).toContain("https://getcitywalk.com");
    expect(urls.some((url) => url.includes("/blog"))).toBe(false);
  });

  it("omits the index when a language has no published posts", async () => {
    listPosts.mockResolvedValue([]);
    expect((await sitemap()).some((route) => route.url.includes("/blog"))).toBe(false);
  });
});
