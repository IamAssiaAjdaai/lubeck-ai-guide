import { useRouter, type Href } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { colors, radius, spacing } from "../design/tokens";
import { formatAudioTime } from "../lib/audio";
import { AUDIO_SKIP_SECONDS, useNarration } from "../lib/narration/NarrationProvider";
import { useTabHostActive } from "../lib/tabHostStore";
import { useNativeLocale } from "../localization/LocaleProvider";
import { NativeIcon } from "./NativeIcon";
import { AppText } from "./ui";

/**
 * Persistent narration bar on every screen (#498). It appears once a narration has
 * started and its place screen is no longer showing the full player. The tab bar is
 * always the lowest thing on screen, so screens that have one show this bar above it.
 */
export function NarrationMiniPlayer({ placement = "global" }: Readonly<{ placement?: "global" | "tabs" }>) {
  const narration = useNarration();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { messages, direction } = useNativeLocale();
  const tabsShown = useTabHostActive();
  const { track } = narration;
  if (!track || narration.hasView) return null;
  if (placement === "global" && tabsShown) return null;

  const busy = narration.preparingSource === track.source || (narration.loading && !narration.playing);
  const actionLabel = narration.ended ? messages.replayAudio : narration.playing ? messages.pauseAudio : messages.playAudio;
  const progress = narration.duration > 0 ? Math.min(narration.currentTime / narration.duration, 1) : 0;
  const href = track.href;

  return (
    <View style={[styles.bar, { paddingBottom: placement === "tabs" ? spacing.sm : Math.max(insets.bottom, spacing.sm), direction }]}>
      <View pointerEvents="none" style={styles.track}>
        <View style={[styles.progress, { width: `${progress * 100}%` }]} />
      </View>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${messages.openAudioGuide}: ${track.title}`}
          accessibilityState={{ disabled: !href }}
          disabled={!href}
          onPress={() => { if (href) router.push(href as Href); }}
          style={({ pressed }) => [styles.info, pressed && styles.pressed]}
        >
          <NativeIcon ios="waveform" android="graphic_eq" color={colors.violet} size={20} />
          <View style={styles.text}>
            <AppText variant="label" numberOfLines={1}>{track.title}</AppText>
            <AppText variant="caption" style={styles.time} numberOfLines={1}>
              {narration.error ? messages.audioUnavailable : `${formatAudioTime(narration.currentTime)} / ${formatAudioTime(narration.duration)}`}
            </AppText>
          </View>
        </Pressable>
        {narration.error ? null : (
          <>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={messages.skipBackAudio}
              accessibilityState={{ disabled: !narration.canSeek }}
              disabled={!narration.canSeek}
              hitSlop={6}
              onPress={() => void narration.seekTo(narration.currentTime - AUDIO_SKIP_SECONDS)}
              style={({ pressed }) => [styles.button, pressed && styles.pressed, !narration.canSeek && styles.disabled]}
            >
              <NativeIcon ios="gobackward.15" android="fast_rewind" color={colors.violet} size={20} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${actionLabel}: ${track.title}`}
              accessibilityState={{ busy, disabled: busy }}
              disabled={busy}
              hitSlop={6}
              onPress={() => void narration.toggle(track)}
              style={({ pressed }) => [styles.button, styles.primary, pressed && styles.pressed, busy && styles.disabled]}
            >
              <NativeIcon ios={narration.playing ? "pause.fill" : "play.fill"} android={narration.playing ? "pause" : "play_arrow"} color={colors.surface} size={20} />
            </Pressable>
          </>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={messages.stopAudio}
          hitSlop={6}
          onPress={narration.stop}
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        >
          <NativeIcon ios="xmark" android="close" color={colors.textMuted} size={18} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { backgroundColor: colors.surface, borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth },
  track: { backgroundColor: colors.violetSoft, height: 3 },
  progress: { backgroundColor: colors.violet, height: "100%" },
  row: { alignItems: "center", flexDirection: "row", gap: spacing.xs, paddingHorizontal: spacing.md, paddingTop: spacing.sm },
  info: { alignItems: "center", flex: 1, flexDirection: "row", gap: spacing.sm, minHeight: 44 },
  text: { flex: 1, minWidth: 0 },
  time: { color: colors.textMuted },
  button: { alignItems: "center", borderRadius: radius.pill, height: 44, justifyContent: "center", width: 44 },
  primary: { backgroundColor: colors.violet },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.4 },
});
