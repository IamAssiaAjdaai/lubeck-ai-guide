import { Link } from "expo-router";
import { View } from "react-native";

import { AppText, PressableSurface, SectionTitle } from "./ui";
import { spacing } from "../design/tokens";
import { usePublicCity } from "../hooks/usePublicContent";
import type { NativeLocale } from "../lib/api/contracts";

const sectionLabels: Readonly<Record<string, string>> = {
  de: "Saisonale Erlebnisse",
  en: "Seasonal experiences",
  da: "Sæsonoplevelser",
  es: "Experiencias de temporada",
  nl: "Seizoensactiviteiten",
  sv: "Säsongsupplevelser",
};

export function SeasonalCityLinks({ citySlug, locale }: { citySlug: string; locale: NativeLocale }) {
  const result = usePublicCity(citySlug, locale);
  if (result.status !== "available") return null;
  const experiences = result.data.places.filter(place => place.status === "seasonal");
  if (experiences.length === 0) return null;
  return (
    <View style={{ gap: spacing.sm }}>
      <SectionTitle>{sectionLabels[locale] ?? sectionLabels.en}</SectionTitle>
      {experiences.map(place => (
        <Link key={place.slug} href={{
          pathname: "/city/[citySlug]/place/[placeSlug]",
          params: { citySlug, placeSlug: place.slug },
        }} asChild>
          <PressableSurface accessibilityRole="link" style={{ paddingVertical: spacing.sm }}>
            <AppText variant="label">{place.content.name}</AppText>
            <AppText variant="caption">{place.content.shortDescription}</AppText>
          </PressableSurface>
        </Link>
      ))}
    </View>
  );
}
