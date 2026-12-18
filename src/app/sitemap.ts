import type { MetadataRoute } from "next";
import { connection } from "next/server";

import { getLegalOperator } from "@/lib/legal";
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
    {
      url: citywalkPublicUrl("/support"),
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: citywalkPublicUrl(LEGAL_PAGE_PATHS.support.de),
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: citywalkPublicUrl("/account-deletion"),
      changeFrequency: "monthly",
      priority: 0.5,
    },
  ];

  if (operator.isConfigured && operator.publicationApproved) {
    for (const page of ["privacy", "terms", "imprint"] as const) {
      for (const path of Object.values(LEGAL_PAGE_PATHS[page])) {
        routes.push({ url: citywalkPublicUrl(path), changeFrequency: "monthly", priority: 0.4 });
      }
    }
  }

  return routes;
}
