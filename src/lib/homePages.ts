import type { Metadata } from "next";

import type { LegalLocale } from "@/lib/legalPages";
import { citywalkPublicUrl } from "@/lib/site";

/** The homepage for travelers and the page for museums and hotels, in both languages. */
/**
 * The Holstentor sample on both homepages. German and English are AI voices
 * (ElevenLabs, marked in the files) and the pages say so; French is spoken by a
 * person. The app and the place pages keep their own recordings.
 */
export const HOLSTENTOR_SAMPLES = {
  de: "/audio/home/holstentor-de.mp3",
  en: "/audio/home/holstentor-en.mp3",
  fr: "/audio/holstentor-fr.mp3",
} as const;

export const HOME_PAGE_PATHS = {
  traveler: { de: "/", en: "/en" },
  partner: { de: "/museen-hotels", en: "/en/museums-hotels" },
} as const satisfies Readonly<Record<string, Readonly<Record<LegalLocale, string>>>>;

export type HomePageKey = keyof typeof HOME_PAGE_PATHS;

/** Where a traveler link that has no web page any more should land, including the former /reisende. */
export function travelerPagePath(pathname: string): string {
  return HOME_PAGE_PATHS.traveler[/^\/(?:de|reisende)(?:\/|$)/i.test(pathname) ? "de" : "en"];
}

export function homePageMetadata({ page, locale, title, description, image }: Readonly<{
  page: HomePageKey;
  locale: LegalLocale;
  title: string;
  description: string;
  image: string;
}>): Metadata {
  const paths = HOME_PAGE_PATHS[page];
  const images = [{ url: citywalkPublicUrl(image), width: 1200, height: 630, alt: title }];
  return {
    title,
    description,
    alternates: {
      canonical: citywalkPublicUrl(paths[locale]),
      languages: {
        de: citywalkPublicUrl(paths.de),
        en: citywalkPublicUrl(paths.en),
        "x-default": citywalkPublicUrl(paths[page === "partner" ? "de" : "en"]),
      },
    },
    robots: { index: true, follow: true },
    openGraph: {
      type: "website",
      url: citywalkPublicUrl(paths[locale]),
      locale: locale === "de" ? "de_DE" : "en_US",
      siteName: "CITYWALK",
      title,
      description,
      images,
    },
    twitter: { card: "summary_large_image", title, description, images: images.map(({ url, alt }) => ({ url, alt })) },
  };
}
