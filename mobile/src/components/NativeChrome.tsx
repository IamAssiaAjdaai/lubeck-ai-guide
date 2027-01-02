import { Image } from "expo-image";
import {
  useLocalSearchParams,
  usePathname,
  useRouter,
  type Href,
} from "expo-router";
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { walkCopy } from "@citywalk/traveler-core/walkCopy";
import { CHROME_MAX_FONT_SCALE, colors, layout, spacing, typography } from "../design/tokens";
import { BRAND_MARK_SIZE, citywalkBrand } from "../design/brand";
import { useNativeLocale } from "../localization/LocaleProvider";
import { LocaleSelector } from "./LocaleSelector";
import { NativeIcon } from "./NativeIcon";
import { ActiveWalkBar } from "./ActiveWalkBar";
import { NarrationMiniPlayer } from "./NarrationMiniPlayer";
import { useRegisterTabHost } from "../lib/tabHostStore";
import { locationFirstCopy } from "../lib/locationFirstCopy";
import { cityAssistantRoute } from "../lib/cityAssistant";
import { activeNativeTab, tabRootKey, useTabScrollCoordinator, useSelectedCity, logTabPress } from "../lib/tabNavigation";

export function NativeBrand({ onBack, variant }: { onBack?: () => void; variant?: "city-hub" }) {
  const router = useRouter(),
    path = usePathname();
  const { locale, direction } = useNativeLocale();
  const nested = path !== "/" && path !== "/saved" && path !== "/profile";
  return (
    <View accessibilityRole="header" testID="native-header" style={[styles.brand, nested && styles.compactBrand, variant === "city-hub" && styles.hubBrand, { direction }]}>
      {nested ? (
        <Pressable accessibilityRole="button" accessibilityLabel={walkCopy(locale).back}
          onPress={onBack ?? (() => router.canGoBack() ? router.back() : router.replace("/"))}
          style={[styles.back, variant === "city-hub" && { minHeight: 44 }]}>
          <NativeIcon ios={direction === "rtl" ? "chevron.right" : "chevron.left"}
            android={direction === "rtl" ? "chevron_right" : "chevron_left"} color={colors.primary} />
        </Pressable>
      ) : null}
      <Pressable accessibilityRole="link" accessibilityLabel={citywalkBrand.name} onPress={() => router.navigate("/")}
        style={[styles.wordmark, { direction: "ltr" }]}>
        <Image source={require("../../assets/images/citywalk-mark.svg")} style={styles.mark} contentFit="contain" />
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE} style={[styles.name, nested && styles.compactName, variant === "city-hub" && styles.hubName]}>{citywalkBrand.name}</Text>
      </Pressable>
      <LocaleSelector showLabel={!nested} />
    </View>
  );
}
export { CHROME_MAX_FONT_SCALE };

export function NativeBottomNavigation({ onScrollToTop, labelMaxFontSizeMultiplier = CHROME_MAX_FONT_SCALE, labelFontScale }: { onScrollToTop: () => void; labelMaxFontSizeMultiplier?: number; labelFontScale?: number }) {
  const { fontScale } = useWindowDimensions();
  const labelScale = Math.min(labelFontScale ?? fontScale ?? 1, labelMaxFontSizeMultiplier);
  const { locale, direction } = useNativeLocale(),
    t = walkCopy(locale);
  const router = useRouter(),
    path = usePathname();
  const { view, section } = useLocalSearchParams<{
    view?: string;
    section?: string;
  }>();
  const selectedCity = useSelectedCity();
  const active = activeNativeTab(path, { section, view });
  const scrollCoordinator = useTabScrollCoordinator();
  useRegisterTabHost();
  const items = [
    { key: "home", label: locationFirstCopy[locale].explore, ios: "safari", android: "explore", href: "/" },
    { key: "map", label: locationFirstCopy[locale].map, ios: "map", android: "map",
      href: { pathname: "/city/[citySlug]/explore", params: { citySlug: selectedCity, view: "map" } } },
    { key: "guide", label: locationFirstCopy[locale].guide, ios: "sparkles", android: "auto_awesome", href: cityAssistantRoute(selectedCity) },
    { key: "saved", label: t.saved, ios: "heart", android: "favorite_border", href: "/saved" },
    { key: "profile", label: t.profile, ios: "person.crop.circle", android: "person_outline", href: "/profile" },
  ] as const;
  return (
    <>
    <NarrationMiniPlayer placement="tabs" />
    <ActiveWalkBar placement="tabs" />
    <View style={styles.navigationHolder}>
    <View style={[styles.navigation, { direction }]} accessibilityRole="tablist">
      {items.map((item) => (
        <Pressable
          key={item.key}
          accessibilityRole="tab"
          accessibilityLabel={item.label}
          accessibilityState={{ selected: active === item.key }}
          onPress={() => {
            scrollCoordinator?.clear();
            if (active !== item.key) {
              logTabPress(item.key, false, "navigate");
              router.navigate(item.href as Href);
              return;
            }
            const root = item.key === "map" ? `/city/${selectedCity}/explore`
              : item.key === "guide" ? `/city/${selectedCity}/assistant`
              : item.key === "profile" ? "/profile"
              : item.key === "home" ? `/:${item.key}`
              : `/saved:${item.key}`;
            if (tabRootKey(path, { section, view }) === root) {
              logTabPress(item.key, true, "scroll-top");
              onScrollToTop();
            } else {
              logTabPress(item.key, true, "return-root-and-scroll-top");
              scrollCoordinator?.request(root);
              router.dismissTo(item.href as Href);
            }
          }}
          style={[styles.tab, active === item.key && styles.tabActive]}
        >
          <NativeIcon
            ios={item.ios}
            android={item.android}
            size={25}
            color={active === item.key ? colors.primary : colors.textMuted}
          />
          <Text
            adjustsFontSizeToFit
            minimumFontScale={0.7}
            maxFontSizeMultiplier={labelMaxFontSizeMultiplier}
            allowFontScaling={false}
            numberOfLines={1}
            style={[
              styles.tabLabel,
              { fontSize: typography.caption.fontSize * labelScale, lineHeight: typography.caption.lineHeight * labelScale },
              { writingDirection: direction, ...(direction === "rtl" ? { lineHeight: 19 } : {}) },
              active === item.key && { color: colors.primary },
            ]}
          >
            {item.key === "saved" && locale === "de" ? "Merkliste" : item.label}
          </Text>
        </Pressable>
      ))}
    </View>
    </View>
    </>
  );
}
const styles = StyleSheet.create({
  back: {
    minHeight: 40,
    width: 40,
    justifyContent: "center",
    alignItems: "center",
  },
  brand: {
    minHeight: 60,
    paddingHorizontal: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  hubBrand: { minHeight: 48, gap: 10 },
  hubName: { color: "#09234D", fontSize: 18, lineHeight: 24, letterSpacing: 1.8, fontWeight: "600" },
  compactBrand: { minHeight: 48, gap: spacing.xs },
  compactName: { fontSize: 15, letterSpacing: 1.2 },
  wordmark: {
    flex: 1,
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flexShrink: 1,
  },
  mark: BRAND_MARK_SIZE,
  name: { flexShrink: 1, color: citywalkBrand.colors.navy, fontSize: 18, fontWeight: "600", letterSpacing: 1.8 },
  navigationHolder: {
    flexShrink: 0,
    alignItems: "center",
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xs,
    paddingBottom: spacing.sm,
    backgroundColor: "transparent",
  },
  // A floating pill: same five tabs and hit areas, lifted off the screen edge.
  navigation: {
    flexShrink: 0,
    width: "100%",
    maxWidth: 576,
    backgroundColor: colors.surface,
    minHeight: layout.navigationHeight + spacing.xs,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.xs,
    borderRadius: 34,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    flexDirection: "row",
    shadowColor: colors.text,
    shadowOpacity: 0.14,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  tab: {
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
    paddingBottom: spacing.xs,
    borderRadius: 28,
  },
  tabActive: { backgroundColor: colors.primarySoft },
  tabLabel: {
    width: "100%",
    ...typography.caption,
    color: colors.textMuted,
    textAlign: "center",
  },
});
