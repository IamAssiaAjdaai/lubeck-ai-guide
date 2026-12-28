import type { MetadataRoute } from "next";
import { connection } from "next/server";

import { blogUrl, type BlogLocale } from "@/lib/blog/blog";
import { listPublishedPosts } from "@/lib/blog/publicBlog.server";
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

/*
 * City and place pages are intentionally not listed: the mobile-only web surface
 * (src/lib/webSurface.ts) redirects them to the homepage, and a sitemap must only
 * list URLs that answer 200. Add them back together with a public classification.
 */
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

  return routes;
}
