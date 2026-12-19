import type { CSSProperties, ReactNode } from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import Link from "next/link";

import { CitywalkLogo } from "@/components/brand/CitywalkLogo";
import { CITYWALK_BRAND } from "@/lib/brand";
import { HOME_PAGE_PATHS, type HomePageKey } from "@/lib/homePages";
import { legalLinkLabel, legalPageLanguage, legalPagePath, type LegalLocale } from "@/lib/legalPages";

import styles from "./home.module.css";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], display: "swap" });

const COPY = {
  de: {
    skip: "Zum Inhalt springen", home: "CITYWALK Startseite", nav: "Hauptnavigation", footerNav: "Fußzeile",
    partner: "Für Museen und Hotels", traveler: "Für Reisende",
    imprint: "Impressum", privacy: "Datenschutz", terms: "AGB", support: "Hilfe",
  },
  en: {
    skip: "Skip to content", home: "CITYWALK home", nav: "Main navigation", footerNav: "Footer",
    partner: "For museums and hotels", traveler: "For travelers",
    imprint: "Imprint", privacy: "Privacy", terms: "Terms", support: "Support",
  },
} as const;

export function HomeShell({ locale, page, sections = [], credit, closing, children }: Readonly<{
  locale: LegalLocale;
  page: HomePageKey;
  sections?: readonly Readonly<{ href: string; label: string }>[];
  credit?: string;
  /** Shown on the dark ground right above the footer links. */
  closing?: ReactNode;
  children: ReactNode;
}>) {
  const copy = COPY[locale];
  const otherLocale = locale === "de" ? "en" : "de";
  const otherPage = page === "partner" ? "traveler" : "partner";
  const colors = {
    "--navy": CITYWALK_BRAND.colors.navy,
    "--teal": CITYWALK_BRAND.colors.teal,
    "--canvas": CITYWALK_BRAND.colors.canvas,
  } as CSSProperties;

  return (
    <div id="top" lang={locale} className={`${styles.page} ${jakarta.className}`} style={colors}>
      <a href="#main" className={styles.skip}>{copy.skip}</a>
      <header className={styles.header}>
        <div className={`${styles.wrap} ${styles.headerBar}`}>
          <Link href={HOME_PAGE_PATHS.partner[locale]} aria-label={copy.home} className={styles.logo}>
            <CitywalkLogo className={styles.lockup} markClassName={styles.mark} />
          </Link>
          <nav aria-label={copy.nav} className={styles.nav}>
            {sections.map(({ href, label }) => <a key={href} href={href} className={styles.sectionLink}>{label}</a>)}
            <Link href={HOME_PAGE_PATHS[otherPage][locale]} prefetch={false}>{copy[otherPage]}</Link>
            <Link href={HOME_PAGE_PATHS[page][otherLocale]} prefetch={false} lang={otherLocale} hrefLang={otherLocale}>
              {otherLocale === "de" ? "Deutsch" : "English"}
            </Link>
          </nav>
        </div>
      </header>
      <main id="main" tabIndex={-1}>
        {children}
        {closing ? <div className={styles.dark}><div className={styles.wrap}>{closing}</div></div> : null}
      </main>
      <div className={styles.dark}>
        <div className={styles.wrap}>
          <footer className={`${styles.footer} ${closing ? styles.footerRule : ""}`}>
            <nav aria-label={copy.footerNav} className={styles.footerNav}>
              <Link href={HOME_PAGE_PATHS[otherPage][locale]} prefetch={false}>{copy[otherPage]}</Link>
              {(["imprint", "privacy", "terms", "support"] as const).map((key) => (
                <Link key={key} href={legalPagePath(key, locale)} hrefLang={legalPageLanguage(locale)} prefetch={false}>
                  {legalLinkLabel(copy[key], locale)}
                </Link>
              ))}
            </nav>
            {credit ? <p className={styles.credit}>{credit}</p> : null}
          </footer>
        </div>
      </div>
    </div>
  );
}
