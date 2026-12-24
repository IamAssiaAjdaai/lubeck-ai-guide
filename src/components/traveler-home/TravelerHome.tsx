import Image from "next/image";
import Link from "next/link";

import { getApprovedStoreLinks } from "@/app/landing-next-preview/storeLinks";
import { CitywalkLogo } from "@/components/brand/CitywalkLogo";
import { cityLaunches } from "@/data/cityAvailability";
import { HOLSTENTOR_SAMPLES, HOME_PAGE_PATHS } from "@/lib/homePages";
import { legalLinkLabel, legalPageLanguage, legalPagePath, type LegalLocale } from "@/lib/legalPages";

import { AudioSample } from "./AudioSample";
import { CityHero } from "./CityHero";
import styles from "./home.module.css";
import { HOME_PHOTO_CREDITS } from "./photoCredits";
import { TRAVELER_HOME_COPY } from "./travelerHomeCopy";

/** Cities with licensed photos, in hero order. The launch configuration decides which of them appear, and how. */
const HOME_CITIES = [
  { slug: "regensburg", name: { de: "Regensburg", en: "Regensburg" } },
  { slug: "lubeck", name: { de: "Lübeck", en: "Lübeck" } },
  { slug: "bremen", name: { de: "Bremen", en: "Bremen" } },
  { slug: "heidelberg", name: { de: "Heidelberg", en: "Heidelberg" } },
  { slug: "nuernberg", name: { de: "Nürnberg", en: "Nuremberg" } },
] as const;

export function TravelerHome({ locale }: { locale: LegalLocale }) {
  const copy = TRAVELER_HOME_COPY[locale];
  const otherLocale = locale === "de" ? "en" : "de";
  const stores = getApprovedStoreLinks();
  const cities = HOME_CITIES
    .filter(({ slug }) => cityLaunches[slug]!.status !== "unpublished")
    .map(({ slug, name }) => {
      const available = cityLaunches[slug]!.status === "available";
      return { slug, name: name[locale], available, status: available ? copy.available : copy.comingSoon };
    });
  const overview = [...cities.filter(({ available }) => available), ...cities.filter(({ available }) => !available)];

  return (
    <div id="top" lang={locale} className={styles.page}>
      <a href="#main" className={styles.skip}>{copy.skip}</a>
      <header className={`${styles.wrap} ${styles.header}`}>
        <Link href={HOME_PAGE_PATHS.traveler[locale]} aria-label={copy.home} className={styles.logo}>
          <CitywalkLogo className={styles.lockup} markClassName={styles.mark} />
        </Link>
        <nav aria-label={copy.nav} className={styles.nav}>
          <a href="#staedte" className={styles.sectionLink}>{copy.cities}</a>
          <a href="#app" className={styles.sectionLink}>{copy.app}</a>
          <Link href={HOME_PAGE_PATHS.partner[locale]} prefetch={false}>{copy.partner}</Link>
          <Link href={HOME_PAGE_PATHS.traveler[otherLocale]} prefetch={false} lang={otherLocale} hrefLang={otherLocale}>{copy.otherLanguage}</Link>
        </nav>
      </header>
      <main id="main" tabIndex={-1}>
        <CityHero
          cities={cities.map(({ slug, name, status }) => ({ slug, name, status }))}
          label={copy.chooseCity}
          phone={
            <div className={styles.phone}>
              <Image src={`/images/home/app-explore-${locale}.webp`} width={660} height={1435} alt={copy.exploreAlt} unoptimized />
            </div>
          }
        >
          <h1>{copy.title}</h1>
          <p className={styles.lead}>{copy.lead}</p>
          <div className={styles.actions}>
            <a href="#app" className={`${styles.button} ${styles.buttonLight}`}>{copy.seeApp}</a>
            <a href="#spaziergang" className={`${styles.button} ${styles.buttonOutline}`}>{copy.seeWalk}</a>
          </div>
        </CityHero>

        <section id="spaziergang" className={`${styles.wrap} ${styles.section}`}>
          <div className={styles.intro}><h2>{copy.walkTitle}</h2><p>{copy.walkText}</p></div>
          <ol className={styles.stops}>
            {copy.stops.map(({ image, name, text }) => (
              <li key={image}>
                <Image src={`/images/home/${image}.webp`} width={600} height={750} alt="" unoptimized />
                <h3>{name}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="app" className={styles.soft}>
          <div className={`${styles.wrap} ${styles.appGrid}`}>
            <div className={styles.appText}>
              <h2>{copy.appTitle}</h2>
              <div className={styles.features}>
                {copy.features.map(({ title, text }) => <div key={title}><h3>{title}</h3><p>{text}</p></div>)}
              </div>
              {/* Store buttons appear only for listings the operator has approved. */}
              <ul className={styles.stores}>
                {(["ios", "android"] as const).map((platform) => (
                  <li key={platform}>
                    {stores[platform]
                      ? <a href={stores[platform]} className={styles.button}>{copy[platform]}</a>
                      : <span>{copy[`${platform}Soon`]}</span>}
                  </li>
                ))}
              </ul>
            </div>
            <div className={`${styles.phone} ${styles.phoneCut}`}>
              <Image src={`/images/home/app-place-${locale}.webp`} width={660} height={1191} alt={copy.placeAlt} unoptimized />
            </div>
          </div>
        </section>

        <section className={`${styles.wrap} ${styles.section}`}>
          <div className={styles.audio}>
            <Image src="/images/home/lubeck-900.webp" width={900} height={1100} alt={copy.holstentorAlt} unoptimized />
            <div>
              <h2>{copy.audioTitle}</h2>
              <p>{copy.audioText}</p>
              <AudioSample src={HOLSTENTOR_SAMPLES[locale]} labels={copy.player} />
            </div>
          </div>
        </section>

        <section id="staedte" className={`${styles.wrap} ${styles.section} ${styles.citiesSection}`}>
          <div className={styles.intro}><h2>{copy.citiesTitle}</h2><p>{copy.citiesText}</p></div>
          <ul className={styles.cities}>
            {overview.map(({ slug, name, available, status }) => (
              <li key={slug} data-available={available}>
                <Image src={slug === "lubeck" ? "/images/home/lubeck-altstadt.webp" : `/images/home/${slug}-900.webp`} width={900} height={1100} alt="" unoptimized />
                <div><h3>{name}</h3><span>{status}</span></div>
              </li>
            ))}
          </ul>
          <p className={styles.suggest}>
            {copy.suggest}{" "}
            <a href={`mailto:support@getcitywalk.com?subject=${encodeURIComponent(copy.suggestSubject)}`}>{copy.suggestLink}</a>
          </p>
        </section>

        <section className={styles.soft}>
          <div className={`${styles.wrap} ${styles.section} ${styles.partner}`}>
            <div>
              <h2>{copy.partnerTitle}</h2>
              <p className={styles.partnerText}>{copy.partnerText}</p>
              <Link href={HOME_PAGE_PATHS.partner[locale]} prefetch={false} className={styles.button}>{copy.partnerCta}</Link>
            </div>
            <ul>
              {copy.partnerPoints.map(({ title, text }) => <li key={title}><h3>{title}</h3><p>{text}</p></li>)}
            </ul>
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <div className={styles.wrap}>
          <nav aria-label={copy.footerNav} className={styles.footerNav}>
            <CitywalkLogo className={styles.lockup} markClassName={styles.mark} />
            <div>
              <h2>{copy.footerDiscover}</h2>
              <a href="#staedte">{copy.cities}</a>
              <a href="#app">{copy.app}</a>
              <Link href={legalPagePath("support", locale)} hrefLang={legalPageLanguage(locale)} prefetch={false}>{legalLinkLabel(copy.support, locale)}</Link>
            </div>
            <div>
              <h2>{copy.footerPartner}</h2>
              <Link href={HOME_PAGE_PATHS.partner[locale]} prefetch={false}>{copy.partner}</Link>
              {/* A full page load: the portal can live on its own address. */}
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
              <a href="/partner">{copy.partnerLogin}</a>
            </div>
            <div>
              <h2>{copy.footerLegal}</h2>
              {(["imprint", "privacy", "terms"] as const).map((key) => (
                <Link key={key} href={legalPagePath(key, locale)} hrefLang={legalPageLanguage(locale)} prefetch={false}>{legalLinkLabel(copy[key], locale)}</Link>
              ))}
            </div>
          </nav>
          <details>
            <summary>{copy.credits}</summary>
            <ul>
              {HOME_PHOTO_CREDITS.map(({ photo, author, source, license }) => (
                <li key={photo}>
                  <a href={source}>{photo}</a>, {author}, {license ? <a href={license.url}>{license.name}</a> : copy.publicDomain}
                </li>
              ))}
            </ul>
            <p>{copy.creditsNote}</p>
          </details>
        </div>
      </footer>
    </div>
  );
}
