import { GERMAN_LEGAL_PAGES_PUBLISHED } from "@/lib/germanLegalRelease";

export type LegalLocale = "en" | "de";

/** Each legal page in both languages. The English paths are used by the apps and stores. */
export const LEGAL_PAGE_PATHS = {
  privacy: { en: "/privacy", de: "/datenschutz" },
  terms: { en: "/terms", de: "/agb" },
  imprint: { en: "/imprint", de: "/impressum" },
  support: { en: "/support", de: "/hilfe" },
} as const satisfies Readonly<Record<string, Readonly<Record<LegalLocale, string>>>>;

export type LegalPageKey = keyof typeof LEGAL_PAGE_PATHS;

/** The language a reader of `locale` gets: German readers get English until the German pages are released. */
export function legalPageLanguage(locale: LegalLocale): LegalLocale {
  return GERMAN_LEGAL_PAGES_PUBLISHED ? locale : "en";
}

export function legalPagePath(page: LegalPageKey, locale: LegalLocale): string {
  return LEGAL_PAGE_PATHS[page][legalPageLanguage(locale)];
}

/** Link text that says so when a German label leads to an English page. */
export function legalLinkLabel(label: string, locale: LegalLocale): string {
  return locale === "de" && legalPageLanguage(locale) === "en" ? `${label} (Englisch)` : label;
}

/** The English page for a German address that is not released yet. */
export function unreleasedLegalRedirect(pathname: string): string | undefined {
  if (GERMAN_LEGAL_PAGES_PUBLISHED) return undefined;
  const path = pathname.replace(/\/+$/, "");
  return Object.values(LEGAL_PAGE_PATHS).find(({ de }) => de === path)?.en;
}

/** German on German pages, English on English legal pages, otherwise the browser language. */
export function consentLocale(pathname: string, browserLanguage: string | undefined): LegalLocale {
  for (const paths of Object.values(LEGAL_PAGE_PATHS)) {
    if (pathname === paths.de) return "de";
    if (pathname === paths.en) return "en";
  }
  if (pathname === "/" || pathname === "/museen-hotels") return "de";
  const pageLanguage = /^\/([a-z]{2})(?:\/|$)/.exec(pathname)?.[1] ?? browserLanguage ?? "";
  return /^de\b/i.test(pageLanguage) ? "de" : "en";
}
