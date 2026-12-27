import type { MetadataRoute } from "next";
import { connection } from "next/server";

import { blogUrl, type BlogLocale } from "@/lib/blog/blog";
import { listPublishedPosts } from "@/lib/blog/publicBlog.server";
import { cityLaunches } from "@/data/cityAvailability";
import { getPublicCitySnapshot } from "@/lib/content/publicRepository.server";
import { getContentSource } from "@/lib/content/source";
import { locales } from "@/lib/i18n";
import { getLegalOperator } from "@/lib/legal";
import { HOME_PAGE_PATHS } from "@/lib/homePages";
import { GERMAN_LEGAL_PAGES_PUBLISHED } from "@/lib/germanLegalRelease";
import { LEGAL_PAGE_PATHS } from "@/lib/legalPages";
import { CITYWALK_PUBLIC_ORIGIN, citywalkPublicUrl } from "@/lib/site";

/**
 * Published blog posts (#645) with hreflang alternates for the language versions
 * that exist. A content outage must not take the rest of the sitemap down.
 */
async function publishedBlogRoutes(): Promise<MetadataRoute.Sitemap> {
  try {
    const routes: MetadataRoute.Sitemap = [];
    for (const locale of ["de", "en"] as const satisfies readonly BlogLocale[]) {
      const posts = await listPublishedPosts(locale);
      if (posts.length === 0) continue;
      routes.push({ url: blogUrl(locale), lastModified: posts[0]!.publishedAt, changeFrequency: "weekly", priority: 0.6 });
      for (const post of posts) {
        const languages = Object.fromEntries([post, ...post.alternates].map((version) => [version.locale, blogUrl(version.locale, version.slug)]));
        routes.push({
          url: blogUrl(locale, post.slug),
          lastModified: post.publishedAt,
          changeFrequency: "monthly",
          priority: 0.6,
          ...(post.alternates.length > 0 ? { alternates: { languages } } : {}),
        });
      }
    }
    return routes;
  } catch {
    return [];
  }
}

/**
 * Public city and place pages of launched cities, one URL per language that has
 * its own content (never a fallback copy), with hreflang alternates. Launched
 * means "available" in the launch table, and the snapshot only holds published
 * content, so drafts and coming-soon cities never appear. A content outage must
 * not take the rest of the sitemap down, so it degrades to no city pages.
 */
async function publishedCityRoutes(): Promise<MetadataRoute.Sitemap> {
  const routes: MetadataRoute.Sitemap = [];
  const source = getContentSource();
  for (const [citySlug, launch] of Object.entries(cityLaunches)) {
    if (launch.status !== "available") continue;
    let snapshot;
    try {
      snapshot = await getPublicCitySnapshot(citySlug, source);
    } catch {
      continue;
    }
    const pages = [
      { path: citySlug, languages: locales.filter((locale) => snapshot.city.content[locale]), priority: 0.7 },
      ...snapshot.places.map((place) => ({
        path: `${citySlug}/${place.slug}`,
        languages: locales.filter((locale) => place.content[locale]),
        priority: 0.6,
      })),
    ];
    for (const { path, languages, priority } of pages) {
      const alternates = { languages: Object.fromEntries(languages.map((locale) => [locale, citywalkPublicUrl(`/${locale}/${path}`)])) };
      for (const locale of languages) {
        routes.push({
          url: citywalkPublicUrl(`/${locale}/${path}`),
          changeFrequency: "weekly",
          priority,
          alternates,
        });
      }
    }
  }
  return routes;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const operator = getLegalOperator();
  const routes: MetadataRoute.Sitemap = [
    {
      url: CITYWALK_PUBLIC_ORIGIN,
      changeFrequency: "weekly",
      priority: 1,
    },
    ...[HOME_PAGE_PATHS.traveler.en, HOME_PAGE_PATHS.partner.de, HOME_PAGE_PATHS.partner.en].map((path) => ({
      url: citywalkPublicUrl(path),
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    {
      url: citywalkPublicUrl("/support"),
      changeFrequency: "monthly",
      priority: 0.5,
    },
    ...(GERMAN_LEGAL_PAGES_PUBLISHED ? [{
      url: citywalkPublicUrl(LEGAL_PAGE_PATHS.support.de),
      changeFrequency: "monthly" as const,
      priority: 0.5,
    }] : []),
    {
      url: citywalkPublicUrl("/account-deletion"),
      changeFrequency: "monthly",
      priority: 0.5,
    },
  ];

  if (operator.isConfigured && operator.publicationApproved) {
    for (const page of ["privacy", "terms", "imprint"] as const) {
      const { en, de } = LEGAL_PAGE_PATHS[page];
      for (const path of GERMAN_LEGAL_PAGES_PUBLISHED ? [en, de] : [en]) {
        routes.push({ url: citywalkPublicUrl(path), changeFrequency: "monthly", priority: 0.4 });
      }
    }
  }

  routes.push(...await publishedBlogRoutes());
  routes.push(...await publishedCityRoutes());

  return routes;
}
