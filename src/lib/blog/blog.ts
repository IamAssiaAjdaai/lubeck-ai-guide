import { citywalkPublicUrl } from "@/lib/site";

export const BLOG_LOCALES = ["de", "en"] as const;
export type BlogLocale = (typeof BLOG_LOCALES)[number];
export const BLOG_STATUSES = ["draft", "in_review", "published", "archived"] as const;
export type BlogStatus = (typeof BLOG_STATUSES)[number];

export const BLOG_LIMITS = Object.freeze({ title: 160, summary: 320, body: 60_000, coverAlt: 200 });
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** What a visitor may see. Never carries status or any staff data. */
export type PublicBlogCover = Readonly<{
  /** Application path, e.g. /api/media/<key>. */
  path: string;
  alt: string;
  width: number | null;
  height: number | null;
  /** Credit line, only when the licence requires attribution. */
  credit?: string;
}>;

export type PublicBlogPost = Readonly<{
  cover?: PublicBlogCover;
  slug: string;
  locale: BlogLocale;
  title: string;
  summary: string;
  body: string;
  publishedAt: Date;
  /** The other published language versions of the same article. */
  alternates: readonly Readonly<{ locale: BlogLocale; slug: string }>[];
}>;

export function isBlogLocale(value: unknown): value is BlogLocale {
  return value === "de" || value === "en";
}

export function isBlogSlug(value: unknown): value is string {
  return typeof value === "string" && value.length <= 120 && SLUG_PATTERN.test(value);
}

/** German is the root language of the site (`/blog`), English lives under `/en`. */
export function blogPath(locale: BlogLocale, slug?: string): string {
  const base = locale === "de" ? "/blog" : "/en/blog";
  return slug ? `${base}/${slug}` : base;
}

export function blogUrl(locale: BlogLocale, slug?: string): string {
  return citywalkPublicUrl(blogPath(locale, slug));
}

export type BlogBlock = Readonly<{ type: "heading" | "paragraph"; text: string }>;

/** Plain text only: a blank line starts a paragraph, a line starting with "## " is a heading. */
export function parseBlogBody(body: string): readonly BlogBlock[] {
  return body
    .replace(/\r\n?/g, "\n")
    .split(/\n{2,}/)
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((chunk): BlogBlock => chunk.startsWith("## ")
      ? { type: "heading", text: chunk.slice(3).trim() }
      : { type: "paragraph", text: chunk.replace(/\n/g, " ") });
}

export type BlogPostInput = Readonly<{
  slug: string;
  locale: BlogLocale;
  title: string;
  summary: string;
  body: string;
  status: BlogStatus;
  /** Posts sharing a group key in one file are language versions of one article. */
  group?: string;
}>;

export function validateBlogPostInput(value: unknown): BlogPostInput {
  if (typeof value !== "object" || value === null) throw new Error("Each post must be an object.");
  const post = value as Record<string, unknown>;
  const fail = (message: string): never => { throw new Error(`Post ${String(post.slug)}/${String(post.locale)}: ${message}`); };
  if (!isBlogSlug(post.slug)) fail("slug must be lowercase letters, digits and single hyphens.");
  if (!isBlogLocale(post.locale)) fail('locale must be "de" or "en".');
  const text = (key: "title" | "summary" | "body"): string => {
    const field = post[key];
    if (typeof field !== "string" || !field.trim()) return fail(`${key} is required.`);
    if (field.length > BLOG_LIMITS[key]) return fail(`${key} is longer than ${BLOG_LIMITS[key]} characters.`);
    return field.trim();
  };
  const status = post.status ?? "draft";
  if (!BLOG_STATUSES.includes(status as BlogStatus)) fail(`status must be one of ${BLOG_STATUSES.join(", ")}.`);
  if (post.group !== undefined && (typeof post.group !== "string" || !post.group.trim())) fail("group must be a non-empty string.");
  return {
    slug: post.slug as string,
    locale: post.locale as BlogLocale,
    title: text("title"),
    summary: text("summary"),
    body: text("body"),
    status: status as BlogStatus,
    ...(typeof post.group === "string" ? { group: post.group.trim() } : {}),
  };
}

function escapeXml(value: string): string {
  return value.replace(/[<>&"']/g, (char) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[char] as string);
}

export function buildBlogFeed(locale: BlogLocale, posts: readonly PublicBlogPost[]): string {
  const title = locale === "de" ? "CITYWALK Blog" : "CITYWALK Blog";
  const description = locale === "de"
    ? "Reisetipps und Stadtgeschichten von CITYWALK."
    : "Travel tips and city stories from CITYWALK.";
  const items = posts.map((post) => [
    "<item>",
    `<title>${escapeXml(post.title)}</title>`,
    `<link>${escapeXml(blogUrl(locale, post.slug))}</link>`,
    `<guid isPermaLink="true">${escapeXml(blogUrl(locale, post.slug))}</guid>`,
    `<pubDate>${post.publishedAt.toUTCString()}</pubDate>`,
    `<description>${escapeXml(post.summary)}</description>`,
    "</item>",
  ].join("")).join("");
  return `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${title}</title><link>${escapeXml(blogUrl(locale))}</link><description>${escapeXml(description)}</description><language>${locale}</language>${items}</channel></rss>`;
}

/** JSON-LD for a post, safe to place inside a script tag. */
export function articleJsonLd(post: PublicBlogPost): string {
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.summary,
    inLanguage: post.locale,
    ...(post.cover ? { image: citywalkPublicUrl(post.cover.path) } : {}),
    datePublished: post.publishedAt.toISOString(),
    mainEntityOfPage: blogUrl(post.locale, post.slug),
    publisher: { "@type": "Organization", name: "CITYWALK", url: citywalkPublicUrl("/") },
  }).replace(/</g, "\\u003c");
}
