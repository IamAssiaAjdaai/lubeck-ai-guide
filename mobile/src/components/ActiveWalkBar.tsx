import { useEffect, useState } from "react";
import { usePathname } from "expo-router";
import type { CuratedProgress } from "@citywalk/traveler-core";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { colors, spacing } from "../design/tokens";
import { usePublicCity } from "../hooks/usePublicContent";
import { loadActiveCuratedWalk, type ActiveCuratedWalk } from "../lib/activeCuratedWalk";
import { activeWalkCopy } from "../lib/activeWalkCopy";
import { usePremiumAccess } from "../hooks/usePremiumAccess";
import { changeCuratedExecutionState, loadCuratedProgress, stepBackCuratedProgress, subscribeCuratedProgress, updateCuratedProgress } from "../lib/curatedProgressStorage";
import { nativePlaceName } from "../lib/displayNames";
import { useNativeLocale } from "../localization/LocaleProvider";
import { WalkDock } from "./WalkDock";
import { useTabHostActive } from "../lib/tabHostStore";

/**
 * Persistent bar while a curated walk is running, on every screen except the walk's own
 * screens. Tapping it returns to the next pending stop. Audio has its own bar (NarrationMiniPlayer).
 */
export function ActiveWalkBar({ placement = "global" }: Readonly<{ placement?: "global" | "tabs" }>) {
  const pathname = usePathname();
  const [walk, setWalk] = useState<ActiveCuratedWalk>();
  const tabsShown = useTabHostActive();
  useEffect(() => {
    let alive = true;
    const refresh = () => { void loadActiveCuratedWalk().then(value => { if (alive) setWalk(value); }, () => undefined); };
    refresh();
    const unsubscribe = subscribeCuratedProgress(refresh);
    return () => { alive = false; unsubscribe(); };
  }, [pathname]);
  if (!walk) return null;
  // Screens with their own tab bar show this bar right above it; everywhere else it sits at the bottom.
  if (placement === "global" && tabsShown) return null;
  // The traveler's own walk screen has its own controls; a tour's bar there reads as a second walk.
  if (/^\/city\/[^/]+\/walk$/.test(pathname)) return null;
  if (pathname.startsWith(`/city/${walk.citySlug}/place/`) || pathname.startsWith(`/city/${walk.citySlug}/tour/${walk.tourSlug}`)) return null;
  return <ActiveWalkBarContent walk={walk} docked={placement === "tabs"} />;
}

function ActiveWalkBarContent({ walk, docked }: { walk: ActiveCuratedWalk; docked: boolean }) {
  const insets = useSafeAreaInsets();
  const { locale, direction } = useNativeLocale();
  const premium = usePremiumAccess();
  const [busy, setBusy] = useState(false);
  const state = usePublicCity(walk.citySlug, locale);
  if (state.status !== "available") return null;
  const placeSlug = walk.stopSlugs[walk.index]!;
  const place = state.data.places.find(value => value.slug === placeSlug);
  if (!place) return null;
  const copy = activeWalkCopy(locale);
  const name = nativePlaceName(walk.citySlug, place.slug, place.content.name, locale);
  const progress = walk.index / walk.stopSlugs.length;
  // Each action re-reads the saved walk, so it can never act on a stale stop.
  const act = (operation: (saved: CuratedProgress) => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    void loadCuratedProgress(walk.citySlug, walk.tourSlug)
      .then(saved => saved ? operation(saved) : undefined)
      .catch(() => undefined)
      .finally(() => setBusy(false));
  };
  return (
    <View style={[styles.bar, { paddingBottom: docked ? 0 : Math.max(insets.bottom, spacing.sm), direction }, docked && styles.docked]}>
      <View pointerEvents="none" style={styles.track}><View style={[styles.progress, { width: `${progress * 100}%` }]} /></View>
      <View style={styles.controls}>
        <WalkDock citySlug={walk.citySlug} place={place} name={name}
          labels={{ progress: copy.progress.replace("{current}", String(walk.index + 1)).replace("{total}", String(walk.stopSlugs.length)), previous: copy.previous, next: copy.mark, details: copy.details, pause: copy.pause }}
          canAudio={walk.citySlug === "lubeck" || premium.active || place.freeAccess === true}
          busy={busy} canGoBack={walk.index > 0}
          onPrevious={() => act(saved => stepBackCuratedProgress(saved))}
          onNext={() => act(saved => updateCuratedProgress(saved, walk.index, "visited"))}
          onPause={() => act(saved => changeCuratedExecutionState(saved, "paused"))} />
      </View>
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
  controls: { paddingHorizontal: spacing.md, paddingBottom: spacing.xs, paddingTop: spacing.xs },
  docked: { marginBottom: spacing.xs },
  pressed: { opacity: 0.7 },
});
