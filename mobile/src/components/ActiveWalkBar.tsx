import { useEffect, useState } from "react";
import { usePathname, useRouter, type Href } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { colors, spacing } from "../design/tokens";
import { usePublicCity } from "../hooks/usePublicContent";
import { loadActiveCuratedWalk, type ActiveCuratedWalk } from "../lib/activeCuratedWalk";
import { activeWalkBarCopy } from "../lib/activeWalkBarCopy";
import { changeCuratedExecutionState, loadCuratedProgress, subscribeCuratedProgress } from "../lib/curatedProgressStorage";
import { nativePlaceName } from "../lib/displayNames";
import { createMobileTripPlaceParams } from "../lib/tripNavigation";
import { useNativeLocale } from "../localization/LocaleProvider";
import { NativeIcon } from "./NativeIcon";
import { AppText } from "./ui";

/**
 * Persistent bar while a curated walk is running, on every screen except the walk's own
 * screens. Tapping it returns to the next pending stop. Audio has its own bar below it.
 */
export function ActiveWalkBar() {
  const pathname = usePathname();
  const [walk, setWalk] = useState<ActiveCuratedWalk>();
  useEffect(() => {
    let alive = true;
    const refresh = () => { void loadActiveCuratedWalk().then(value => { if (alive) setWalk(value); }, () => undefined); };
    refresh();
    const unsubscribe = subscribeCuratedProgress(refresh);
    return () => { alive = false; unsubscribe(); };
  }, [pathname]);
  if (!walk) return null;
  if (pathname.startsWith(`/city/${walk.citySlug}/place/`) || pathname.startsWith(`/city/${walk.citySlug}/tour/${walk.tourSlug}`)) return null;
  return <ActiveWalkBarContent walk={walk} />;
}

function ActiveWalkBarContent({ walk }: { walk: ActiveCuratedWalk }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { locale, direction } = useNativeLocale();
  const state = usePublicCity(walk.citySlug, locale);
  if (state.status !== "available") return null;
  const placeSlug = walk.stopSlugs[walk.index]!;
  const place = state.data.places.find(value => value.slug === placeSlug);
  if (!place) return null;
  const copy = activeWalkBarCopy[locale] ?? activeWalkBarCopy.en;
  const name = nativePlaceName(walk.citySlug, place.slug, place.content.name, locale);
  const detail = copy.stop.replace("{n}", String(walk.index + 1)).replace("{total}", String(walk.stopSlugs.length)).replace("{name}", name);
  const progress = walk.index / walk.stopSlugs.length;
  const pause = () => { void loadCuratedProgress(walk.citySlug, walk.tourSlug).then(progress => progress ? changeCuratedExecutionState(progress, "paused") : undefined).catch(() => undefined); };
  const resume = () => router.push({
    pathname: "/city/[citySlug]/place/[placeSlug]",
    params: createMobileTripPlaceParams({ id: `published-${walk.tourSlug}`, citySlug: walk.citySlug, stopSlugs: walk.stopSlugs, source: "published" }, walk.index),
  } as Href);
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, spacing.sm), direction }]}>
      <View pointerEvents="none" style={styles.track}><View style={[styles.progress, { width: `${progress * 100}%` }]} /></View>
      <View style={styles.line}><Pressable accessibilityRole="button" accessibilityLabel={`${copy.open}. ${detail}`} onPress={resume} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
        <NativeIcon ios="figure.walk" android="directions_walk" color={colors.primary} size={20} />
        <View style={styles.text}>
          <AppText variant="label" numberOfLines={1}>{copy.title}</AppText>
          <AppText variant="caption" style={styles.detail} numberOfLines={1}>{detail}</AppText>
        </View>
        <NativeIcon ios={direction === "rtl" ? "chevron.left" : "chevron.right"} android={direction === "rtl" ? "chevron_left" : "chevron_right"} color={colors.textMuted} size={16} />
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={copy.pause} hitSlop={6} onPress={pause} style={({ pressed }) => [styles.close, pressed && styles.pressed]}>
        <NativeIcon ios="xmark" android="close" color={colors.textMuted} size={18} />
      </Pressable></View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { backgroundColor: colors.surface, borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth },
  track: { backgroundColor: colors.primarySoft, height: 3 },
  progress: { backgroundColor: colors.primary, height: "100%" },
  line: { alignItems: "center", flexDirection: "row" }, close: { alignItems: "center", height: 44, justifyContent: "center", marginEnd: spacing.sm, marginTop: spacing.xs, width: 44 },
  row: { flex: 1, alignItems: "center", flexDirection: "row", gap: spacing.sm, minHeight: 52, paddingHorizontal: spacing.md, paddingTop: spacing.sm },
  text: { flex: 1, minWidth: 0 },
  detail: { color: colors.textMuted },
  pressed: { opacity: 0.7 },
});
