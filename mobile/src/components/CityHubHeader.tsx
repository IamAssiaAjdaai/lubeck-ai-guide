import { Link } from "expo-router";
import { Image as Artwork } from "expo-image";
import { Platform, StyleSheet, View } from "react-native";
import type { PublicCity } from "../lib/api/contracts";
import { citywalkApi } from "../lib/api/instance";
import { cityHubBundledPhoto } from "../lib/cityHubPhotography";
import { nativeCityName } from "../lib/displayNames";
import { selectImageUrl, selectPrimaryImageMedia } from "../lib/releasePhotography";
import { useNativeLocale } from "../localization/LocaleProvider";
import { colors } from "../design/tokens";
import { LocaleSelector } from "./LocaleSelector";
import { NativeContentImage } from "./NativeContentImage";
import { NativeIcon } from "./NativeIcon";
import { AppText, PressableSurface } from "./ui";

const copy = {
  en: { switch: "Change city", explore: "Explore" },
  de: { switch: "Stadt wechseln", explore: "Entdecke" },
  es: { switch: "Cambiar ciudad", explore: "Explora" },
  nl: { switch: "Andere stad", explore: "Ontdek" },
  da: { switch: "Skift by", explore: "Udforsk" },
  sv: { switch: "Byt stad", explore: "Utforska" },
  ar: { switch: "تغيير المدينة", explore: "اكتشف" },
} as const;

/** City hub header: the chosen city's photo behind the switcher pill and a large title. Credits live under About. */
export function CityHubHeader({ city }: { city: PublicCity }) {
  const { locale, direction } = useNativeLocale();
  const name = nativeCityName(city.slug, city.content.name, locale);
  const t = copy[locale];
  const media = selectPrimaryImageMedia(city.media ?? []);
  const uri = selectImageUrl(media, undefined, undefined, "hero");
  const bundled = !uri ? cityHubBundledPhoto(city.slug) : undefined;
  const source = uri ? { uri: citywalkApi.resolveUrl(uri) } : bundled?.source;
  const hasPhoto = Boolean(source);
  return <View testID="city-hub-header" style={[styles.header, hasPhoto && styles.photoHeader, { direction }]}>
    {hasPhoto ? <View pointerEvents="none" accessible={false} style={StyleSheet.absoluteFill}>
      <NativeContentImage source={source} contentFit="cover" contentPosition="center" accessibilityLabel={name} style={StyleSheet.absoluteFill} />
      <Artwork source={require("../../assets/images/city-hub-cinematic-wash.svg")} contentFit="fill" style={[StyleSheet.absoluteFill, direction === "rtl" && { transform: [{ scaleX: -1 }] }]} />
    </View> : null}
    <View style={styles.top}>
      <Link href="/?section=cities" asChild>
        <PressableSurface accessibilityRole="link" accessibilityLabel={`${name} · ${t.switch}`} style={styles.pill}>
          <NativeIcon ios="mappin.and.ellipse" android="place" color="#008875" size={18} />
          <AppText style={styles.city} numberOfLines={1}>{name}</AppText>
          <NativeIcon ios="chevron.down" android="expand_more" color={colors.textMuted} size={15} />
        </PressableSurface>
      </Link>
      <LocaleSelector />
    </View>
    <AppText accessibilityRole="header" style={[styles.title, hasPhoto && styles.photoTitle]}>{t.explore} {name}</AppText>
  </View>;
}

const styles = StyleSheet.create({
  header: { gap: 10, paddingTop: 4, paddingBottom: 6 },
  photoHeader: { minHeight: 190, padding: 14, borderRadius: 22, overflow: "hidden", justifyContent: "space-between", backgroundColor: "#09234D" },
  photoTitle: { color: "#FFFFFF", textShadowColor: "rgba(0,0,0,0.35)", textShadowRadius: 8 },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  pill: { minHeight: 44, alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14, borderRadius: 22, backgroundColor: colors.surface, boxShadow: "0px 2px 10px rgba(9,35,77,0.10)" },
  city: { color: colors.text, fontSize: 16, lineHeight: 21, fontWeight: "600", flexShrink: 1 },
  title: { color: "#09234D", fontFamily: Platform.OS === "ios" ? "Georgia" : "serif", fontSize: 34, lineHeight: 40, fontWeight: "700", letterSpacing: -0.6 },
});
