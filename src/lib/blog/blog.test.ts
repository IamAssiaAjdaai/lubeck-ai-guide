import { describe, expect, it } from "vitest";

import { articleJsonLd, blogPath, blogUrl, buildBlogFeed, isBlogSlug, parseBlogBody, validateBlogPostInput, type PublicBlogPost } from "@/lib/blog/blog";

const post: PublicBlogPost = {
  slug: "ein-tag-in-luebeck", locale: "de", title: "Ein Tag in Lübeck <b>&</b>", summary: "Kurz & gut", body: "x",
  publishedAt: new Date("2026-12-01T10:00:00Z"), alternates: [{ locale: "en", slug: "one-day-in-lubeck" }],
};

describe("blog paths", () => {
  it("serves German at the root and English under /en", () => {
    expect(blogPath("de")).toBe("/blog");
    expect(blogPath("en", "one-day")).toBe("/en/blog/one-day");
    expect(blogUrl("de", "a")).toBe("https://getcitywalk.com/blog/a");
  });
  it("accepts only simple slugs", () => {
    expect(isBlogSlug("one-day-in-lubeck")).toBe(true);
    for (const bad of ["Bad", "a_b", "a/b", "", "-a", "a--b", "../x"]) expect(isBlogSlug(bad)).toBe(false);
  });
});

describe("parseBlogBody", () => {
  it("makes paragraphs and headings from plain text and never HTML", () => {
    expect(parseBlogBody("## Altstadt\n\nErster Absatz\nzweite Zeile\n\n\n<script>x</script>")).toEqual([
      { type: "heading", text: "Altstadt" },
      { type: "paragraph", text: "Erster Absatz zweite Zeile" },
      { type: "paragraph", text: "<script>x</script>" },
    ]);
  });
});

describe("validateBlogPostInput", () => {
  const valid = { slug: "a-b", locale: "de", title: "T", summary: "S", body: "B" };
  it("defaults to draft and trims", () => {
    expect(validateBlogPostInput({ ...valid, title: "  T  " })).toMatchObject({ status: "draft", title: "T" });
  });
  it.each([
    [{ ...valid, slug: "Bad Slug" }, /slug/],
    [{ ...valid, locale: "fr" }, /locale/],
    [{ ...valid, title: "" }, /title/],
    [{ ...valid, summary: "x".repeat(400) }, /summary/],
    [{ ...valid, status: "live" }, /status/],
    [{ ...valid, group: "" }, /group/],
  ])("rejects %#", (input, message) => {
    expect(() => validateBlogPostInput(input)).toThrow(message);
  });
});

describe("feed and structured data", () => {
  it("escapes XML in the feed", () => {
    const xml = buildBlogFeed("de", [post]);
    expect(xml).toContain("Ein Tag in Lübeck &lt;b&gt;&amp;&lt;/b&gt;");
    expect(xml).toContain("<link>https://getcitywalk.com/blog/ein-tag-in-luebeck</link>");
    expect(xml).not.toContain("<b>");
  });
  it("cannot break out of the JSON-LD script tag", () => {
    const json = articleJsonLd({ ...post, title: "</script><script>alert(1)</script>" });
    expect(json).not.toContain("</script>");
    expect(JSON.parse(json.replace(/\\u003c/g, "<"))).toMatchObject({ "@type": "Article", inLanguage: "de" });
  });
});
