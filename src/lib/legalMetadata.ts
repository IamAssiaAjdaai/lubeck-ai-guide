import type { Metadata } from "next";

import { LEGAL_PAGE_PATHS, type LegalLocale, type LegalPageKey } from "@/lib/legalPages";
import { citywalkPublicUrl } from "@/lib/site";

export function legalAlternates(page: LegalPageKey, locale: LegalLocale): NonNullable<Metadata["alternates"]> {
  const paths = LEGAL_PAGE_PATHS[page];
  return {
    canonical: citywalkPublicUrl(paths[locale]),
    languages: {
      en: citywalkPublicUrl(paths.en),
      de: citywalkPublicUrl(paths.de),
      "x-default": citywalkPublicUrl(paths.en),
    },
  };
}
