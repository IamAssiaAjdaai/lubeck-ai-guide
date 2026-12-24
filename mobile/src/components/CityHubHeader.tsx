import { Link } from "expo-router";
import { StyleSheet, View } from "react-native";
import type { PublicCity } from "../lib/api/contracts";
import { citywalkApi } from "../lib/api/instance";
import { selectImageUrl, selectPrimaryImageMedia } from "../lib/releasePhotography";
import { nativeCityName } from "../lib/displayNames";
import { cityHubBundledPhoto } from "../lib/cityHubPhotography";
import { useNativeLocale } from "../localization/LocaleProvider";
import { colors } from "../design/tokens";
import { LocaleSelector } from "./LocaleSelector";
import { NativeContentImage } from "./NativeContentImage";
import { NativeIcon } from "./NativeIcon";
import { AppText, PressableSurface } from "./ui";

const switchCopy = {
  en: "Change city", de: "Stadt wechseln", es: "Cambiar ciudad", nl: "Andere stad", da: "Skift by", sv: "Byt stad", ar: "تغيير المدينة",
} as const;

/** The city photo shown behind the header (published image first, then the licensed bundled one). */
export function cityHubHeaderPhoto(city: PublicCity) {
  const media = selectPrimaryImageMedia(city.media ?? []);
  const uri = selectImageUrl(media, undefined, undefined, "hero");
  const bundled = !uri ? cityHubBundledPhoto(city.slug) : undefined;
  return { source: uri ? { uri: citywalkApi.resolveUrl(uri) } : bundled?.source, bundled, attribution: bundled ? undefined : media?.attribution };
}

/** Slim city header: the city photo behind a city switcher pill and the language button. No title. */
export function CityHubHeader({ city }: { city: PublicCity }) {
  const { locale, direction } = useNativeLocale();
  const name = nativeCityName(city.slug, city.content.name, locale);
  const { source } = cityHubHeaderPhoto(city);
  return <View testID="city-hub-header" style={[styles.header, { direction }]}>
    <View pointerEvents="none" accessible={false} style={StyleSheet.absoluteFill}>
      <NativeContentImage source={source} contentFit="cover" contentPosition={{ top: "55%", left: "50%" }} accessibilityLabel={name} style={StyleSheet.absoluteFill} />
    </View>
    <View style={styles.top}>
      <Link href="/?section=cities" asChild>
        <PressableSurface accessibilityRole="link" accessibilityLabel={`${name} · ${switchCopy[locale]}`} style={styles.pill}>
          <NativeIcon ios="mappin.and.ellipse" android="place" color="#008875" size={18} />
          <AppText style={styles.city} numberOfLines={1}>{name}</AppText>
          <NativeIcon ios="chevron.down" android="expand_more" color={colors.textMuted} size={15} />
        </PressableSurface>
      </Link>
      <LocaleSelector />
    </View>
  </View>;
}

const styles = StyleSheet.create({
  header: { minHeight: 156, borderRadius: 24, overflow: "hidden", backgroundColor: "#09234D", padding: 12 },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  pill: { minHeight: 44, flexShrink: 1, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14, borderRadius: 22, backgroundColor: colors.surface, boxShadow: "0px 2px 10px rgba(9,35,77,0.18)" },
  city: { color: colors.text, fontSize: 16, lineHeight: 21, fontWeight: "600", flexShrink: 1 },
});
