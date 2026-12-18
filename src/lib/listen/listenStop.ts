import type { PublicCitySnapshot } from "@/lib/content/publicRepository.server";
import { isLocale, languages, locales, type Locale } from "@/lib/i18n";
import type { PublicPartner } from "@/lib/partners/types";

export type ListenStop = Readonly<{
  citySlug: string;
  placeSlug: string;
  /** Language of the page and of the audio. The audio is never another language. */
  locale: Locale;
  title: string;
  shortDescription?: string;
  /** Differs from `locale` when the text is not translated. */
  textLocale: Locale;
  partner: PublicPartner;
  audio?: Readonly<{ url: string; durationSeconds?: number }>;
  audioLocales: readonly Locale[];
  /** Walk of the same partner that contains this stop. */
  tourSlug?: string;
}>;

export function resolveListenStop(
  snapshot: PublicCitySnapshot,
  placeSlug: string,
  wanted: Readonly<{ lang?: string | null; acceptLanguage?: string | null }>,
): ListenStop | undefined {
  const place = [...snapshot.places, ...(snapshot.seasonalExperiences ?? [])].find(({ slug }) => slug === placeSlug);
  const partners = snapshot.partners;
  const partner = partners && Object.hasOwn(partners.places, placeSlug) ? partners.places[placeSlug] : undefined;
  if (!place || !partner) return undefined;

  const audioLocales = locales.filter((locale) => place.audio?.[locale]);
  const textLocales = locales.filter((locale) => place.content[locale]);
  const preferred = [...(isLocale(wanted.lang) ? [wanted.lang] : []), ...readAcceptLanguage(wanted.acceptLanguage), "en", "de"] as const;
  const pick = (available: readonly Locale[]) => preferred.find((locale) => available.includes(locale as Locale)) as Locale | undefined ?? available[0];
  const locale = pick(audioLocales) ?? pick(textLocales);
  const textLocale = locale && place.content[locale] ? locale : pick(textLocales);
  if (!locale || !textLocale) return undefined;

  const content = place.content[textLocale]!;
  const url = place.audio?.[locale];
  const durationSeconds = snapshot.media?.places[placeSlug]?.find((media) => media.kind === "audio" && media.url === url)?.durationSeconds;
  const tour = snapshot.tours.find(({ slug, stops }) =>
    partners!.tours[slug]?.slug === partner.slug && stops.some((stop) => stop.placeSlug === placeSlug));
  return {
    citySlug: snapshot.city.slug, placeSlug, locale, textLocale, partner, audioLocales,
    title: content.name,
    ...(content.shortDescription ? { shortDescription: content.shortDescription } : {}),
    ...(url ? { audio: { url, ...(durationSeconds ? { durationSeconds } : {}) } } : {}),
    ...(tour ? { tourSlug: tour.slug } : {}),
  };
}

export function languageLabel(locale: Locale): string {
  return languages[locale].nativeName;
}

/** Supported languages of the phone, best first. */
export function readAcceptLanguage(header: string | null | undefined): Locale[] {
  return (header ?? "").slice(0, 500).split(",")
    .map((part) => {
      const [tag = "", ...params] = part.trim().toLowerCase().split(";");
      const q = Number(params.map((param) => param.trim()).find((param) => param.startsWith("q="))?.slice(2) ?? 1);
      return { locale: tag.split("-")[0], q: Number.isFinite(q) ? q : 0 };
    })
    .filter(({ q }) => q > 0)
    .sort((a, b) => b.q - a.q)
    .flatMap(({ locale }) => isLocale(locale) ? [locale] : []);
}
