import type { Metadata } from "next";

import { GERMAN_LEGAL_PAGES_PUBLISHED } from "@/lib/germanLegalRelease";
import { LEGAL_PAGE_PATHS, type LegalLocale, type LegalPageKey } from "@/lib/legalPages";
import { citywalkPublicUrl } from "@/lib/site";

export function legalAlternates(page: LegalPageKey, locale: LegalLocale): NonNullable<Metadata["alternates"]> {
  const paths = LEGAL_PAGE_PATHS[page];
  return {
    canonical: citywalkPublicUrl(paths[locale]),
    languages: {
      en: citywalkPublicUrl(paths.en),
      ...(GERMAN_LEGAL_PAGES_PUBLISHED ? { de: citywalkPublicUrl(paths.de) } : {}),
      "x-default": citywalkPublicUrl(paths.en),
    },
  };
}
