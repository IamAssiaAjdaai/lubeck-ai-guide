import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";

import { CitywalkLogo } from "@/components/brand/CitywalkLogo";
import { CITYWALK_BRAND } from "@/lib/brand";
import { HOME_PAGE_PATHS } from "@/lib/homePages";
import { GERMAN_LEGAL_PAGES_PUBLISHED } from "@/lib/germanLegalRelease";
import { LEGAL_PAGE_PATHS, type LegalLocale, type LegalPageKey } from "@/lib/legalPages";

import styles from "./public-info.module.css";

const COPY = {
  en: {
    skip: "Skip to content", home: "CITYWALK home", nav: "Legal navigation", back: "Back to CITYWALK",
    privacy: "Privacy", terms: "Terms", imprint: "Imprint", support: "Support", deletion: "Account deletion",
  },
  de: {
    skip: "Zum Inhalt springen", home: "CITYWALK Startseite", nav: "Rechtliche Navigation", back: "Zurück zu CITYWALK",
    privacy: "Datenschutz", terms: "AGB", imprint: "Impressum", support: "Hilfe", deletion: "Konto löschen (Englisch)",
  },
} as const;

/** `page` names a page that exists in both languages and adds the language link. */
export function PublicInfoLayout({ children, locale = "en", page }: {
  children: ReactNode;
  locale?: LegalLocale;
  page?: LegalPageKey;
}) {
  const copy = COPY[locale];
  const other = locale === "de" ? "en" : "de";
  const colors = {
    "--info-navy": CITYWALK_BRAND.colors.navy,
    "--info-teal": CITYWALK_BRAND.colors.teal,
    "--info-canvas": CITYWALK_BRAND.colors.canvas,
    "--info-white": CITYWALK_BRAND.colors.white,
  } as CSSProperties;

  return (
    <div className={styles.page} style={colors} lang={locale}>
      <a href="#public-info-content" className={styles.skip}>{copy.skip}</a>
      <header className={styles.header}>
        <div className={styles.bar}>
          <Link href={HOME_PAGE_PATHS.traveler[locale]} aria-label={copy.home} className={styles.logo}>
            <CitywalkLogo className={styles.lockup} markClassName={styles.mark} />
          </Link>
          <nav className={styles.nav} aria-label={copy.nav}>
            {(["privacy", "terms", "imprint", "support"] as const).map((key) => (
              <Link key={key} href={LEGAL_PAGE_PATHS[key][locale]}>{copy[key]}</Link>
            ))}
            <Link href="/account-deletion">{copy.deletion}</Link>
          </nav>
          {page && GERMAN_LEGAL_PAGES_PUBLISHED ? (
            <Link href={LEGAL_PAGE_PATHS[page][other]} lang={other} hrefLang={other} className={styles.language}>
              {other === "de" ? "Deutsch" : "English"}
            </Link>
          ) : null}
        </div>
      </header>
      <main id="public-info-content" tabIndex={-1} className={styles.content}>
        {children}
      </main>
      <footer className={styles.footer}>
        <div className={styles.bar}>
          <span>© 2026 CITYWALK</span>
          <Link href={HOME_PAGE_PATHS.traveler[locale]}>{copy.back}</Link>
        </div>
      </footer>
    </div>
  );
}
