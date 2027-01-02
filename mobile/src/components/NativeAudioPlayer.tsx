import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { Pressable, StyleSheet, View, type AccessibilityActionEvent, type GestureResponderEvent } from "react-native";

import { formatAudioTime } from "../lib/audio";
import { colors, radius, spacing } from "../design/tokens";
import { useNativeLocale } from "../localization/LocaleProvider";
import { AppText, Card, PrimaryButton, StatusMessage } from "./ui";
import { NativeIcon } from "./NativeIcon";
import type { PartnerStop } from "../lib/partnerListenCounts";
import { AUDIO_SKIP_SECONDS, useNarration } from "../lib/narration/NarrationProvider";

export { AUDIO_SKIP_SECONDS, AUDIO_SPEEDS } from "../lib/narration/NarrationProvider";

type NativeAudioPlayerProps = Readonly<{
  source: string;
  headers?: Record<string, string>;
  title: string;
  durationSeconds?: number;
  assetLocale?: string;
  /** Route that opens this place again from the mini-player. */
  href?: string;
  partnerStop?: PartnerStop;
}>;

/**
 * Full narration controls on a place screen. Playback itself lives in the app-wide
 * NarrationProvider, so it continues in the mini-player after the traveler leaves (#498).
 */
export function NativeAudioPlayer({ source, headers, title, durationSeconds, assetLocale, href, partnerStop }: NativeAudioPlayerProps) {
  const { locale, messages } = useNativeLocale();
  const narration = useNarration();
  const { attachView } = narration;
  const [dragTime, setDragTime] = useState<number>();
  const [trackWidth, setTrackWidth] = useState(0);
  // Only while its screen is in front: a covered screen stays mounted and must not hide the mini-player.
  useFocusEffect(useCallback(() => attachView(source), [attachView, source]));

  const active = narration.track?.source === source;
  const preparing = narration.preparingSource === source;
  const duration = active ? narration.duration : positiveDuration(durationSeconds) ?? 0;
  const currentTime = active ? narration.currentTime : 0;
  const playing = active && narration.playing;
  const ended = active && narration.ended;
  const canSeek = active && narration.canSeek;
  const play = () => void narration.toggle({ source, headers, title, durationSeconds, assetLocale, href, partnerStop });
  const seekTo = (seconds: number) => { if (canSeek) void narration.seekTo(seconds); };
  // Drag anywhere on the bar. Its children ignore touches, so locationX is relative to the bar.
  const timeAt = (event: GestureResponderEvent) =>
    trackWidth > 0 ? Math.min(Math.max(event.nativeEvent.locationX / trackWidth, 0), 1) * duration : 0;

  if (active && narration.error) {
    return <View><StatusMessage>{messages.audioUnavailable}</StatusMessage><PrimaryButton label={messages.retry} tone="secondary" onPress={narration.retry} /></View>;
  }

  const busy = preparing || (active && narration.loading && !playing && !ended);
  const actionLabel = ended
    ? messages.replayAudio
    : playing
      ? messages.pauseAudio
      : messages.playAudio;
  const shownTime = dragTime ?? currentTime;
  const progress = duration > 0 ? Math.min(shownTime / duration, 1) : 0;
  const speedLabel = `${formatAudioRate(narration.rate, locale)}×`;

  return (
    <Card style={styles.player}>
      <View accessible accessibilityLabel={title} style={styles.header}>
        <View style={styles.audioIcon}>
          <NativeIcon ios="waveform" android="graphic_eq" color={colors.violet} size={22} />
        </View>
        <View style={styles.titleBlock}>
          <AppText variant="heading">{messages.audioGuide}</AppText>
          <AppText variant="caption" style={styles.time}>
            {formatAudioTime(shownTime)} / {formatAudioTime(duration)}
          </AppText>
        </View>
      </View>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={`${messages.audioPosition}: ${title}`}
        accessibilityValue={{ min: 0, max: Math.round(duration), now: Math.round(shownTime), text: `${formatAudioTime(shownTime)} / ${formatAudioTime(duration)}` }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        accessibilityState={{ disabled: !canSeek }}
        onAccessibilityAction={(event: AccessibilityActionEvent) => {
          const delta = event.nativeEvent.actionName === "increment" ? AUDIO_SKIP_SECONDS : event.nativeEvent.actionName === "decrement" ? -AUDIO_SKIP_SECONDS : 0;
          if (delta) seekTo(currentTime + delta);
        }}
        onLayout={(event) => setTrackWidth(event.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => canSeek}
        onMoveShouldSetResponder={() => canSeek}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(event) => setDragTime(timeAt(event))}
        onResponderMove={(event) => setDragTime(timeAt(event))}
        onResponderRelease={(event) => { const target = timeAt(event); setDragTime(undefined); seekTo(target); }}
        onResponderTerminate={() => setDragTime(undefined)}
        style={styles.seekArea}
      >
        <View pointerEvents="none" style={styles.track}>
          <View style={[styles.progress, { width: `${progress * 100}%` }]} />
        </View>
        <View pointerEvents="none" style={[styles.thumb, { left: `${progress * 100}%` }, !canSeek && styles.thumbHidden]} />
      </View>
      <View style={styles.controls}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={messages.skipBackAudio}
          accessibilityState={{ disabled: !canSeek }}
          disabled={!canSeek}
          hitSlop={8}
          onPress={() => seekTo(currentTime - AUDIO_SKIP_SECONDS)}
          style={({ pressed }) => [styles.iconButton, pressed && styles.pressed, !canSeek && styles.disabled]}
        >
          <NativeIcon ios="gobackward.15" android="fast_rewind" color={colors.violet} size={22} />
        </Pressable>
        <View style={styles.mainAction}>
          <PrimaryButton
            label={busy ? messages.loadingAudio : actionLabel}
            accessibilityLabel={`${actionLabel}: ${title}`}
            accessibilityState={{ busy, disabled: busy }}
            busy={busy}
            haptic="light"
            leadingIcon={<NativeIcon ios={playing ? "pause.fill" : "play.fill"} android={playing ? "pause" : "play_arrow"} color={colors.violet} size={19} />}
            onPress={play}
            tone="secondary"
          />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={messages.skipForwardAudio}
          accessibilityState={{ disabled: !canSeek }}
          disabled={!canSeek}
          hitSlop={8}
          onPress={() => seekTo(currentTime + AUDIO_SKIP_SECONDS)}
          style={({ pressed }) => [styles.iconButton, pressed && styles.pressed, !canSeek && styles.disabled]}
        >
          <NativeIcon ios="goforward.15" android="fast_forward" color={colors.violet} size={22} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={messages.audioSpeed.replace("{speed}", speedLabel)}
          hitSlop={8}
          onPress={narration.changeSpeed}
          style={({ pressed }) => [styles.speedButton, pressed && styles.pressed]}
        >
          <AppText variant="caption" style={styles.speedText}>{speedLabel}</AppText>
        </Pressable>
      </View>
    </Card>
  );
}

export function formatAudioRate(rate: number, locale: string): string {
  try { return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(rate); } catch { return String(rate); }
}

function positiveDuration(value: number | undefined): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : undefined;
}

const styles = StyleSheet.create({
  player: { backgroundColor: colors.violetSoft, borderColor: "transparent" },
  header: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.sm,
  },
  audioIcon: { alignItems: "center", backgroundColor: colors.surface, borderRadius: radius.pill, height: 44, justifyContent: "center", width: 44 },
  titleBlock: { flex: 1 },
  time: { color: colors.textMuted },
  seekArea: { height: 32, justifyContent: "center" },
  track: { backgroundColor: "#DDD3F7", borderRadius: radius.pill, height: 4, overflow: "hidden" },
  progress: { backgroundColor: colors.violet, borderRadius: radius.pill, height: "100%" },
  thumb: { backgroundColor: colors.violet, borderRadius: radius.pill, height: 14, marginLeft: -7, position: "absolute", width: 14 },
  thumbHidden: { opacity: 0 },
  controls: { alignItems: "center", flexDirection: "row", gap: spacing.xs },
  mainAction: { flex: 1 },
  iconButton: { alignItems: "center", backgroundColor: colors.surface, borderRadius: radius.pill, height: 44, justifyContent: "center", width: 44 },
  speedButton: { alignItems: "center", backgroundColor: colors.surface, borderRadius: radius.pill, height: 44, justifyContent: "center", minWidth: 52, paddingHorizontal: spacing.xs },
  speedText: { color: colors.violet, fontWeight: "700" },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.4 },
});
