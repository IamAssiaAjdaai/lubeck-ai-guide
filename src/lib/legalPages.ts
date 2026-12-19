export type LegalLocale = "en" | "de";

/** Each legal page in both languages. The English paths are used by the apps and stores. */
export const LEGAL_PAGE_PATHS = {
  privacy: { en: "/privacy", de: "/datenschutz" },
  terms: { en: "/terms", de: "/agb" },
  imprint: { en: "/imprint", de: "/impressum" },
  support: { en: "/support", de: "/hilfe" },
} as const satisfies Readonly<Record<string, Readonly<Record<LegalLocale, string>>>>;

export type LegalPageKey = keyof typeof LEGAL_PAGE_PATHS;

/** German on German pages, English on English legal pages, otherwise the browser language. */
export function consentLocale(pathname: string, browserLanguage: string | undefined): LegalLocale {
  for (const paths of Object.values(LEGAL_PAGE_PATHS)) {
    if (pathname === paths.de) return "de";
    if (pathname === paths.en) return "en";
  }
  if (pathname === "/" || pathname === "/reisende") return "de";
  const pageLanguage = /^\/([a-z]{2})(?:\/|$)/.exec(pathname)?.[1] ?? browserLanguage ?? "";
  return /^de\b/i.test(pageLanguage) ? "de" : "en";
}
