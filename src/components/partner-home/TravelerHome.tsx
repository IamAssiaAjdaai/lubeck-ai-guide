import Image from "next/image";

import { getApprovedStoreLinks } from "@/app/landing-next-preview/storeLinks";
import type { LegalLocale } from "@/lib/legalPages";

import { HomeShell } from "./HomeShell";
import styles from "./home.module.css";

export const TRAVELER_HOME_COPY = {
  de: {
    metaTitle: "CITYWALK für Reisende | Stadtrundgänge, die in Ihre Zeit passen",
    metaDescription: "Die CITYWALK-App plant Spaziergänge nach Ihrer Zeit und Ihren Interessen, mit Geschichten zu den Orten am Weg. Start in Lübeck.",
    title: "Ein Stadtrundgang, der in Ihre Zeit passt",
    lead: "Sagen Sie der CITYWALK-App, wie lange Sie Zeit haben und was Sie interessiert. Sie plant den Weg und erzählt, was es unterwegs zu sehen gibt. Los geht es in Lübeck.",
    ios: "Im App Store laden",
    android: "Bei Google Play laden",
    iosSoon: "iPhone-App: bald im App Store",
    androidSoon: "Android-App: bald bei Google Play",
    illustration: "Illustration der App, kein Bildschirmfoto",
    illustrationAlt: "Illustration der CITYWALK-App mit einem Rundgang durch die Lübecker Altstadt",
    howTitle: "In drei Schritten unterwegs",
    steps: [
      { title: "Zeit angeben", text: "Wählen Sie, wie lange der Rundgang dauern oder wann er enden soll." },
      { title: "Interessen wählen", text: "Geschichte, Architektur oder etwas anderes: Der Weg richtet sich danach." },
      { title: "Losgehen", text: "Sehen Sie sich die Route an und starten Sie. Wo es eine Aufnahme in Ihrer Sprache gibt, hören Sie unterwegs zu." },
    ],
  },
  en: {
    metaTitle: "CITYWALK for travelers | City walks that fit your time",
    metaDescription: "The CITYWALK app plans walks around your time and interests, with stories about the places on your way. Starting in Lübeck.",
    title: "A city walk that fits the time you have",
    lead: "Tell the CITYWALK app how long you have and what you like. It plans the route and tells you about the places on the way. It starts in Lübeck.",
    ios: "Download on the App Store",
    android: "Get it on Google Play",
    iosSoon: "iPhone app: coming soon to the App Store",
    androidSoon: "Android app: coming soon to Google Play",
    illustration: "Illustration of the app, not a screenshot",
    illustrationAlt: "Illustration of the CITYWALK app showing a walk through Lübeck’s Old Town",
    howTitle: "On your way in three steps",
    steps: [
      { title: "Set your time", text: "Choose how long the walk should take or when you want to be back." },
      { title: "Pick your interests", text: "History, architecture or something else: the route follows your choice." },
      { title: "Start walking", text: "Look over the route and go. Where there is a recording in your language, you can listen on the way." },
    ],
  },
} as const satisfies Readonly<Record<LegalLocale, unknown>>;

/** Store buttons appear only for listings the operator has approved; otherwise the page says "coming soon". */
export function TravelerHome({ locale }: { locale: LegalLocale }) {
  const copy = TRAVELER_HOME_COPY[locale];
  const stores = getApprovedStoreLinks();

  return (
    <HomeShell locale={locale} page="traveler">
      <section className={styles.hero}>
        <div className={`${styles.wrap} ${styles.heroGrid}`}>
          <div>
            <h1>{copy.title}</h1>
            <p className={styles.lead}>{copy.lead}</p>
            <ul className={styles.stores}>
              {(["ios", "android"] as const).map((platform) => (
                <li key={platform}>
                  {stores[platform]
                    ? <a href={stores[platform]} className={styles.button}>{copy[platform]}</a>
                    : <span className={styles.soon}>{copy[`${platform}Soon`]}</span>}
                </li>
              ))}
            </ul>
          </div>
          <figure className={styles.illustration}>
            <Image src="/images/landing-next/citywalk-app-illustration.webp" width={900} height={822} alt={copy.illustrationAlt} priority unoptimized />
            <figcaption>{copy.illustration}</figcaption>
          </figure>
        </div>
      </section>
      <section className={`${styles.wrap} ${styles.section}`}>
        <h2>{copy.howTitle}</h2>
        <ol className={styles.steps}>
          {copy.steps.map(({ title, text }) => <li key={title}><h3>{title}</h3><p>{text}</p></li>)}
        </ol>
      </section>
    </HomeShell>
  );
}
