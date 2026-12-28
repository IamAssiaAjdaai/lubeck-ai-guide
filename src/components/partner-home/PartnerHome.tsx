import Image from "next/image";
import QRCode from "qrcode";

import { landmarks } from "@/data/landmarks";
import { HOLSTENTOR_SAMPLES, HOME_PAGE_PATHS } from "@/lib/homePages";
import { CITYWALK_SUPPORT_EMAIL } from "@/lib/legal";
import type { LegalLocale } from "@/lib/legalPages";
import { citywalkPublicUrl } from "@/lib/site";

import { HomeShell } from "./HomeShell";
import { ListenDemo, type ListenDemoTrack } from "./ListenDemo";
import styles from "./home.module.css";
import { DEMO_MAILTO, PARTNER_HOME_COPY } from "./partnerHomeCopy";

const DEMO_LANGUAGES = [["de", "Deutsch"], ["en", "English"], ["fr", "Français"]] as const;

/** Text and recording of the same place in the same language; nothing is borrowed across languages. */
const demoTracks: readonly ListenDemoTrack[] = DEMO_LANGUAGES.map(([locale, language]) => {
  const content = landmarks.find(({ slug }) => slug === "holstentor")!.content[locale];
  return { locale, language, src: HOLSTENTOR_SAMPLES[locale], name: content.name, text: content.description };
});

function SampleQrCode({ locale }: { locale: LegalLocale }) {
  const url = citywalkPublicUrl(HOME_PAGE_PATHS.traveler[locale]);
  const { size, data } = QRCode.create(url, { errorCorrectionLevel: "M" }).modules;
  let path = "";
  data.forEach((dark, index) => {
    if (dark) path += `M${index % size} ${Math.floor(index / size)}h1v1h-1z`;
  });
  return (
    <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`QR-Code: ${url}`} shapeRendering="crispEdges">
      <path fill="currentColor" d={path} />
    </svg>
  );
}

export function PartnerHome({ locale }: { locale: LegalLocale }) {
  const copy = PARTNER_HOME_COPY[locale];
  const { report, pricing } = copy;
  const sum = (key: "scans" | "started" | "completed") => report.rows.reduce((total, row) => total + row[key], 0);

  return (
    <HomeShell
      locale={locale}
      sections={copy.nav}
      credit={copy.photoCredit}
      closing={
        <section className={styles.closing}>
          <h2>{copy.closing.title}</h2>
          <p>{copy.closing.text}</p>
          <a href={DEMO_MAILTO} className={`${styles.button} ${styles.buttonLight}`}>{copy.demoCta}</a>
        </section>
      }
    >
      <section className={styles.hero}>
        <div className={`${styles.wrap} ${styles.heroGrid}`}>
          <div>
            <h1>{copy.title}</h1>
            <p className={styles.lead}>{copy.lead}</p>
            <div className={styles.actions}>
              <a href={DEMO_MAILTO} className={styles.button}>{copy.demoCta}</a>
              <a href="#ablauf" className={styles.textLink}>{copy.howCta}</a>
            </div>
          </div>
          <div className={styles.scene}>
            <div className={styles.sign}>
              <p className={styles.signTitle}>{copy.sign.title}</p>
              <p>{copy.sign.place}</p>
              <div className={styles.qr}><SampleQrCode locale={locale} /></div>
              <p className={styles.signHint}>{copy.sign.hint}</p>
            </div>
            <ListenDemo tracks={demoTracks} initialLocale={locale} labels={copy.player} />
            <p className={styles.caption}>{copy.player.caption}</p>
          </div>
        </div>
      </section>

      <section id="ablauf" className={`${styles.wrap} ${styles.section}`}>
        <h2>{copy.howTitle}</h2>
        <ol className={styles.steps}>
          {copy.steps.map(({ title, text }) => <li key={title}><h3>{title}</h3><p>{text}</p></li>)}
        </ol>
      </section>

      <section className={styles.band}>
        <Image src="/images/partner-home/holstentor-wide.webp" fill sizes="100vw" alt="" unoptimized className={styles.bandPhoto} />
        <div className={styles.wrap}>
          <div className={styles.bandCard}>
            <h2>{copy.walk.title}</h2>
            <p>{copy.walk.text}</p>
          </div>
        </div>
      </section>

      <section className={`${styles.wrap} ${styles.section}`}>
        <h2>{copy.audienceTitle}</h2>
        <div className={styles.audiences}>
          {copy.audiences.map(({ title, points }) => (
            <div key={title}>
              <h3>{title}</h3>
              <ul>{points.map((point) => <li key={point}>{point}</li>)}</ul>
            </div>
          ))}
        </div>
      </section>

      <div className={styles.white}>
        <section id="leistung" className={`${styles.wrap} ${styles.section} ${styles.aside}`}>
          <h2>{copy.offerTitle}</h2>
          <div className={styles.offers}>
            {copy.offers.map(({ title, text }) => <div key={title}><h3>{title}</h3><p>{text}</p></div>)}
          </div>
        </section>
        <section className={`${styles.wrap} ${styles.section} ${styles.report}`}>
          <h2 id="report-title">{report.title}</h2>
          <p className={styles.reportText}>{report.text}</p>
          <div className={styles.tableBox} role="region" aria-labelledby="report-title" tabIndex={0}>
            <table>
              <caption>{report.sample}</caption>
              <thead><tr>{report.columns.map((column) => <th key={column} scope="col">{column}</th>)}</tr></thead>
              <tbody>
                {report.rows.map((row) => (
                  <tr key={`${row.stop}-${row.language}`}>
                    <th scope="row">{row.stop}</th><td>{row.language}</td><td>{row.scans}</td><td>{row.started}</td><td>{row.completed}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr><th scope="row">{report.total}</th><td /><td>{sum("scans")}</td><td>{sum("started")}</td><td>{sum("completed")}</td></tr>
              </tfoot>
            </table>
          </div>
        </section>
      </div>

      <section id="preise" className={`${styles.wrap} ${styles.section}`}>
        <h2>{pricing.title}</h2>
        <p className={styles.pricingText}>{pricing.text}</p>
        <div className={styles.plans}>
          {pricing.plans.map(({ name, price, monthly, points }) => (
            <div key={name} className={styles.plan}>
              <h3>{name}</h3>
              <p className={styles.price}><strong>{price}</strong> {pricing.period}</p>
              <p>{monthly}</p>
              <ul>{points.map((point) => <li key={point}>{point}</li>)}</ul>
              <a href={`mailto:${CITYWALK_SUPPORT_EMAIL}?subject=${encodeURIComponent(`${pricing.subject} ${name}`)}`} className={styles.button}>{pricing.cta}</a>
            </div>
          ))}
        </div>
      </section>

      <section className={`${styles.wrap} ${styles.section}`}>
        <h2>{copy.trustTitle}</h2>
        <div className={styles.trust}>
          {copy.trust.map(({ title, text }) => <div key={title}><h3>{title}</h3><p>{text}</p></div>)}
        </div>
      </section>

      <section id="fragen" className={`${styles.wrap} ${styles.section} ${styles.aside} ${styles.faq}`}>
        <h2>{copy.faqTitle}</h2>
        <div>
          {copy.faq.map(({ title, text }, index) => (
            <details key={title} open={index === 0}><summary>{title}</summary><p>{text}</p></details>
          ))}
        </div>
      </section>
    </HomeShell>
  );
}
