import { nextSeasonOpening, parseSeasonalWindow, seasonalStatus } from "../../../packages/traveler-core/src/seasonalWindow";
import { Link } from "expo-router";
import { StyleSheet, View } from "react-native";

import { AppText, PressableSurface, SectionTitle } from "./ui";
import { MediaAttribution } from "./MediaAttribution";
import { NativeContentImage } from "./NativeContentImage";
import { NativeIcon } from "./NativeIcon";
import { colors, radius, spacing } from "../design/tokens";
import { seasonalCollectionPresentation } from "../lib/lubeckSeasonalPhotography";
import type { NativeLocale, PublicCitySummaryResponse } from "../lib/api/contracts";

const copy: Readonly<Record<string, {
  section: string; count: (count: number) => string; next: string;
  statuses: readonly [string, string, string, string, string];
}>> = {
  de: { section: "Saisonale Erlebnisse", count: n => n === 1 ? "1 Erlebnis" : `${n} Erlebnisse`, next: "Öffnet wieder", statuses: ["Demnächst", "Jetzt geöffnet", "Derzeit geschlossen", "Beendet", "Öffnungszeiten unbekannt"] },
  en: { section: "Seasonal experiences", count: n => n === 1 ? "1 experience" : `${n} experiences`, next: "Next opening", statuses: ["Upcoming", "Open now", "Closed now", "Ended", "Hours unavailable"] },
  da: { section: "Sæsonoplevelser", count: n => n === 1 ? "1 oplevelse" : `${n} oplevelser`, next: "Åbner næste gang", statuses: ["Kommende", "Åbent nu", "Lukket nu", "Afsluttet", "Åbningstider ukendte"] },
  es: { section: "Experiencias de temporada", count: n => n === 1 ? "1 experiencia" : `${n} experiencias`, next: "Próxima apertura", statuses: ["Próximamente", "Abierto ahora", "Cerrado ahora", "Finalizado", "Horario no disponible"] },
  nl: { section: "Seizoensactiviteiten", count: n => n === 1 ? "1 activiteit" : `${n} activiteiten`, next: "Opent weer", statuses: ["Binnenkort", "Nu open", "Nu gesloten", "Afgelopen", "Openingstijden onbekend"] },
  sv: { section: "Säsongsupplevelser", count: n => n === 1 ? "1 upplevelse" : `${n} upplevelser`, next: "Öppnar nästa gång", statuses: ["Kommande", "Öppet nu", "Stängt nu", "Avslutat", "Öppettider okända"] },
};

function seasonalDate(locale: string, date: string) {
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
    .format(new Date(date + "T00:00:00Z"));
}

export function SeasonalCityLinks({ data, locale }: { data: PublicCitySummaryResponse; locale: NativeLocale }) {
  const { city, seasonalExperiences: experiences = [] } = data;
  if (!experiences.length) return null;
  const label = copy[locale] ?? copy.en;
  const windows = experiences.flatMap(({ season }) => {
    const window = parseSeasonalWindow(season);
    return window ? [window] : [];
  });
  const start = windows.map(({ startDate }) => startDate).sort()[0];
  const end = windows.map(({ endDate }) => endDate).sort().at(-1);
  const collection = seasonalCollectionPresentation(city.slug, experiences.map(({ slug }) => slug), locale);
  const photo = collection?.photo;
  const title = collection?.title ?? city.content.name;
  return (
    <View style={styles.section}>
      <SectionTitle>{label.section}</SectionTitle>
      <Link href={{ pathname: "/city/[citySlug]/explore", params: { citySlug: city.slug, seasonal: "1" } }} asChild>
        <PressableSurface accessibilityRole="link" style={styles.card}>
          {photo ? <NativeContentImage source={photo.source} contentFit="cover" accessible={false} style={styles.photo} /> : null}
          <View style={styles.body}>
            <View style={styles.copy}>
              <AppText variant="label" style={styles.title}>{title}</AppText>
              {start && end ? <AppText variant="caption" style={styles.detail}>{seasonalDate(locale, start)} – {seasonalDate(locale, end)}</AppText> : null}
              <AppText variant="caption" style={styles.count}>{label.count(experiences.length)}</AppText>
            </View>
            <NativeIcon ios="chevron.right" android="chevron_right" size={20} color={colors.surface} />
          </View>
        </PressableSurface>
      </Link>
      <MediaAttribution attribution={photo?.attribution} />
    </View>
  );
}

export function seasonalLabel(locale: string, status: ReturnType<typeof seasonalStatus>) {
  const index = { upcoming: 0, open: 1, closed: 2, expired: 3, unavailable: 4 } as const;
  return (copy[locale] ?? copy.en).statuses[index[status]];
}

export function seasonalOpeningLabel(locale: string, season: unknown, timezone: string | undefined, now: Date) {
  const next = nextSeasonOpening(season, timezone, now);
  if (!next) return;
  const label = copy[locale] ?? copy.en;
  return `${label.next} · ${seasonalDate(locale, next.date)} · ${next.time}`;
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  card: { backgroundColor: colors.primary, borderRadius: radius.lg, overflow: "hidden" },
  photo: { width: "100%", aspectRatio: 1.8 },
  body: { padding: spacing.lg, gap: spacing.sm, alignItems: "center", flexDirection: "row" },
  copy: { flex: 1, gap: spacing.xs },
  title: { color: colors.surface, fontSize: 24, lineHeight: 30 },
  detail: { color: colors.surface },
  count: { color: colors.surface, fontWeight: "700" },
});

export function exteriorOnlyLabel(locale: NativeLocale) {
  return {
    de: "Nur von außen", en: "Exterior only", da: "Kun udefra",
    es: "Solo visita exterior", nl: "Alleen buitenkant", sv: "Endast utifrån",
    ar: "المشاهدة من الخارج فقط",
  }[locale];
}
