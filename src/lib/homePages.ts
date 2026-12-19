import type { Metadata } from "next";

import type { LegalLocale } from "@/lib/legalPages";
import { citywalkPublicUrl } from "@/lib/site";

/** The partner homepage (#491) and the traveler page (#492) in both languages. */
export const HOME_PAGE_PATHS = {
  partner: { de: "/", en: "/en" },
  traveler: { de: "/reisende", en: "/en/travelers" },
} as const satisfies Readonly<Record<string, Readonly<Record<LegalLocale, string>>>>;

export type HomePageKey = keyof typeof HOME_PAGE_PATHS;

/** Where a traveler link that has no web page any more should land. */
export function travelerPagePath(pathname: string): string {
  return HOME_PAGE_PATHS.traveler[/^\/de(?:\/|$)/i.test(pathname) ? "de" : "en"];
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
