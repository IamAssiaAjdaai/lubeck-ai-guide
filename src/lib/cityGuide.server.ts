import { calculateDistanceMeters, formatDistance } from "../../packages/traveler-core/src/distance";
import { localSeasonDate, publishedSeasonHours, resolvePlaceOpening, seasonalStatus } from "../../packages/traveler-core/src/seasonalWindow";
import { resolvePublicLocalization, type PublicCitySnapshot } from "@/lib/content/publicRepository.server";
import { GUIDE_KNOWLEDGE_SOURCE_LOCALE, type GuideKnowledgeItem } from "@/lib/guideKnowledge.server";
import { type Locale } from "@/lib/i18n";
import { retrieveVerifiedKnowledge } from "@/lib/knowledgeRetriever.server";
import type { VerifiedKnowledgeProvider } from "@/lib/verifiedKnowledge.server";

const copy: Partial<Record<Locale, readonly [string, string, string, string, string]>> & { en: readonly [string, string, string, string, string] } = {
  de: ["Empfohlene Orte", "Luftlinie", "In Renovierung – nur von außen", "Nur von außen", "Vorgeschlagene Reihenfolge, keine berechnete Route"],
  en: ["Suggested places", "straight-line distance", "Under renovation – exterior only", "Exterior only", "Suggested order, no calculated route"],
  da: ["Forslag til steder", "i fugleflugtslinje", "Under renovering – kun udefra", "Kun udefra", "Foreslået rækkefølge, ingen beregnet rute"],
  es: ["Lugares recomendados", "en línea recta", "En obras – solo exterior", "Solo exterior", "Orden sugerido, sin ruta calculada"],
  nl: ["Aanbevolen plekken", "hemelsbreed", "In renovatie – alleen buitenkant", "Alleen buitenkant", "Voorgestelde volgorde, geen berekende route"],
  sv: ["Föreslagna platser", "fågelvägen", "Under renovering – endast utsidan", "Endast utsidan", "Föreslagen ordning, ingen beräknad rutt"],
  ar: ["أماكن مقترحة", "المسافة بخط مستقيم", "قيد الترميم – من الخارج فقط", "من الخارج فقط", "ترتيب مقترح دون حساب المسار"],
};

export function parseCityGuideDate(value: unknown): Date | undefined {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return;
  const date = new Date(value + "T12:00:00Z");
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) return;
  return date;
}

export async function cityGuidePrompt(input: {
  snapshot: PublicCitySnapshot;
  question: string;
  previousQuestion?: string;
  previousAnswer?: string;
  locale: Locale;
  provider: VerifiedKnowledgeProvider;
  at: Date;
  requestedDate?: string;
}): Promise<{ systemPrompt: string; knowledge: readonly GuideKnowledgeItem[]; answer?: string; heading: string }> {
  const { snapshot, question, previousQuestion, previousAnswer, locale, provider, at, requestedDate } = input;
  const { city } = snapshot;
  const date = requestedDate ?? localSeasonDate(city.timezone, at);
  const [heading, straightLine, renovation, exterior, order] = copy[locale] ?? copy.en;
  const text = question.toLocaleLowerCase(locale);
  const nearby = /nearby|near |closest|nær|tæt på|dichtbij|nabij|nahe|nära|cerca/.test(text);
  const duration = /(\d+|one|two|three|ein|zwei|drei|to|tre|un|dos|tres|een|twee|drie|två)\s*(hours?|stunden?|timer|horas?|uur|timmar?)|ساعة|ساعتين|ساعات/.test(text);
  const itinerary = duration || /itinerar|promenad|walk|spazier|rundgang|paseo|wandeling/.test(text);
  const seasonal = /christmas|weihnacht|julemark|navidad|kerstmark|julmark/.test(text);
  const free = /\bfree\b|kostenlos|gratis|gratuit/.test(text);
  const supported = nearby || itinerary || seasonal || free ||
    /visit|recommend|bezienswaard|aanrad|besøge|sehens|empfehl|besök|recomiend|atracci|things to see/.test(text) ||
    // Broad "what should I see / what is best" questions in every supported language.
    /\bsee\b|sights?|highlights?|must[- ]see|\bbest\b|\bfirst\b|sehen|zuerst|schönste|beste|empfiehl|sevær|bedste|anbefal|først|primero|mejor|\bver\b|visitar|recomend|zien|eerst|aanbev|sevärd|bästa|rekommend|först|أول|أفضل|معالم|أزور|أشاهد|أرى/.test(text);
  const places = [...new Map([...snapshot.places, ...(snapshot.seasonalExperiences ?? [])].map(place => [place.slug, place])).values()];
  const mentions = (query: string) => places.filter((place) => {
    const name = resolvePublicLocalization(place.content, locale)?.content.name;
    return [name, place.slug.replaceAll("-", " ")].some(value =>
      value && query.includes(value.toLocaleLowerCase(locale)));
  });
  const named = mentions(text);
  const mentionedFollowUp = nearby && /mentioned|those places|nævnte|genoemde|genannten|erwähnten|mencionad|nämnda/.test(text);
  const mentioned = mentionedFollowUp ? mentions(previousAnswer?.toLocaleLowerCase(locale) ?? "") : [];
  const anchor = nearby ? named[0] ?? mentions(previousQuestion?.toLocaleLowerCase(locale) ?? "")[0] : undefined;
  const chunks = supported ? await provider.listVerifiedChunks({
    citySlug: city.slug, placeSlugs: places.map(place => place.slug), locale: GUIDE_KNOWLEDGE_SOURCE_LOCALE,
  }) : [];
  const verified = provider.filterCityCmsSources ? await provider.filterCityCmsSources(city.slug, chunks) : chunks;
  const grouped = Map.groupBy(verified, chunk => chunk.placeSlug);
  const candidatePlaces = mentionedFollowUp ? mentioned : itinerary && named.length ? named : places;
  const candidates = candidatePlaces.flatMap(place => {
    const name = resolvePublicLocalization(place.content, locale)?.content.name;
    if (!name || (!seasonal && place.category !== "see") || (free && place.pricing !== "free")) return [];
    const availability = resolvePlaceOpening(place, city.timezone, at);
    const hours = place.status === "seasonal" ? publishedSeasonHours(place.season, date) : undefined;
    if (seasonal !== (place.status === "seasonal") || (seasonal && (!hours ||
      (!requestedDate && seasonalStatus(place.season, city.timezone, at) !== "open")))) return [];
    if (availability.status === "closed") return [];
    const meters = anchor && place !== anchor ? calculateDistanceMeters(anchor.coordinates, place.coordinates) : undefined;
    if (nearby && (meters === undefined || meters > 1000)) return [];
    const [retrieved] = retrieveVerifiedKnowledge({
      citySlug: city.slug, placeSlug: place.slug, locale: GUIDE_KNOWLEDGE_SOURCE_LOCALE, question, limit: 1,
    }, grouped.get(place.slug) ?? []);
    if (!retrieved) return [];
    const limitation = availability.status === "renovation" ? renovation :
      availability.environment === "outdoor" ? exterior : undefined;
    const distance = meters === undefined ? undefined : formatDistance(meters, locale);
    const visit = itinerary && Number.isFinite(place.durationMinutes) ? new Intl.NumberFormat(locale, { style: "unit", unit: "minute" }).format(place.durationMinutes) : undefined;
    const line = [name, limitation, distance ? `${distance} (${straightLine})` : undefined, hours, visit].filter(Boolean).join(" — ");
    return [{ line, meters, retrieved, placeSlug: place.slug }];
  });
  if (nearby) candidates.sort((a, b) => a.meters! - b.meters!);
  const selected = candidates.slice(0, 5);
  const knowledge = selected.map(({ retrieved, placeSlug }) => ({ role: "city" as const, citySlug: city.slug, placeSlug, retrieved }));
  const answer = supported && selected.length ? [itinerary ? order : heading, ...selected.map(({ line }, i) => `${i + 1}. ${line}`)].join("\n") : undefined;
  return {
    answer,
    heading,
    knowledge,
    systemPrompt: `Return JSON matching the response schema. For the answer field write exactly this approved localized heading and nothing else: ${JSON.stringify(heading)}. Use insufficient_evidence and an empty usedChunkIds array. The server independently renders the verified facts and citations.`,
  };
}
