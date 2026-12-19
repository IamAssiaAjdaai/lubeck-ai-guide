import type { MetadataRoute } from "next";
import { connection } from "next/server";

import { getLegalOperator } from "@/lib/legal";
import { HOME_PAGE_PATHS } from "@/lib/homePages";
import { GERMAN_LEGAL_PAGES_PUBLISHED } from "@/lib/germanLegalRelease";
import { LEGAL_PAGE_PATHS } from "@/lib/legalPages";
import { CITYWALK_PUBLIC_ORIGIN, citywalkPublicUrl } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const operator = getLegalOperator();
  const routes: MetadataRoute.Sitemap = [
    {
      url: CITYWALK_PUBLIC_ORIGIN,
      changeFrequency: "weekly",
      priority: 1,
    },
    ...[HOME_PAGE_PATHS.partner.en, HOME_PAGE_PATHS.traveler.de, HOME_PAGE_PATHS.traveler.en].map((path) => ({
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

  return routes;
}
