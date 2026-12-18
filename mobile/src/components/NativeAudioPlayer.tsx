import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, View, type AccessibilityActionEvent, type GestureResponderEvent } from "react-native";

import { formatAudioTime } from "../lib/audio";
import { colors, radius, spacing } from "../design/tokens";
import { useNativeLocale } from "../localization/LocaleProvider";
import { AppText, Card, PrimaryButton, StatusMessage } from "./ui";
import { NativeIcon } from "./NativeIcon";
import { registerAudioDiagnosticPlayer } from "../lib/audioDiagnostics";
import { prepareNarrationAudio, narrationAudioSessionState } from "../lib/narrationAudioSession";
import { loadAudioResumePosition, saveAudioResumePosition } from "../lib/audioResume";

export const AUDIO_SKIP_SECONDS = 15;
/** Tapping the speed control cycles through these rates (#498). */
export const AUDIO_SPEEDS = [1, 1.25, 1.5, 2, 0.75] as const;
const RESUME_SAVE_INTERVAL_SECONDS = 15;

type NativeAudioPlayerProps = Readonly<{
  source: string;
  headers?: Record<string, string>;
  title: string;
  durationSeconds?: number;
  assetLocale?: string;
}>;

export function NativeAudioPlayer(props: NativeAudioPlayerProps) {
  const [attempt, setAttempt] = useState(0);
  return <AudioPlayerAttempt key={`${props.source}:${attempt}`} {...props} retry={() => setAttempt(value => value + 1)} />;
}
function AudioPlayerAttempt({
  source,
  headers,
  title,
  durationSeconds,
  assetLocale,
  retry,
}: NativeAudioPlayerProps & { retry: () => void }) {
  const { locale, messages } = useNativeLocale();
  const player = useAudioPlayer({ uri: source, ...(headers ? { headers } : {}) }, { updateInterval: 500 });
  const status = useAudioPlayerStatus(player);
  const [actionError, setActionError] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [rate, setRate] = useState<number>(1);
  const [dragTime, setDragTime] = useState<number>();
  const pendingPlay = useRef(false);
  const mounted = useRef(true);
  const resume = useRef<Promise<number | undefined> | undefined>(undefined);
  const lockScreen = useRef(false);
  const lastSaved = useRef(0);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  useEffect(() => registerAudioDiagnosticPlayer(player, {
    source, requestedLocale: locale, assetLocale,
    sample: () => ({ ...player.currentStatus, muted: player.muted, volume: player.volume, sessionSetup: narrationAudioSessionState() }),
  }), [player, source, locale, assetLocale]);
  useEffect(() => { resume.current = loadAudioResumePosition(source); }, [source]);
  const duration = positiveDuration(status.duration) ??
    positiveDuration(durationSeconds) ?? 0;
  const currentTime = Math.min(Math.max(status.currentTime, 0), duration || Infinity);
  const ended = status.didJustFinish || (duration > 0 && currentTime >= duration - 0.25);
  const position = useRef({ currentTime, duration, ended });
  useEffect(() => { position.current = { currentTime, duration, ended }; });

  // Remember where the traveler is: on pause, every few seconds while playing,
  // and when leaving the screen. A finished narration starts over next time.
  useEffect(() => {
    if (ended) { lastSaved.current = 0; void saveAudioResumePosition(source, 0, duration); return; }
    if (currentTime <= 0) return;
    if (!status.playing || Math.abs(currentTime - lastSaved.current) >= RESUME_SAVE_INTERVAL_SECONDS) {
      lastSaved.current = currentTime;
      void saveAudioResumePosition(source, currentTime, duration);
    }
  }, [source, status.playing, currentTime, duration, ended]);
  useEffect(() => () => {
    const last = position.current;
    if (!last.ended && last.currentTime > 0) void saveAudioResumePosition(source, last.currentTime, last.duration);
    if (lockScreen.current) {
      try { player.clearLockScreenControls(); } catch { /* the player may already be released */ }
    }
  }, [player, source]);

  async function takeResumePosition() {
    const pending = resume.current;
    resume.current = undefined;
    return pending ? await pending.catch(() => undefined) : undefined;
  }

  async function togglePlayback() {
    if (pendingPlay.current) return;
    setActionError(false);
    try {
      if (status.playing) {
        player.pause();
        return;
      }
      pendingPlay.current = true;
      setPreparing(true);
      await prepareNarrationAudio();
      if (!mounted.current) return;
      const resumeAt = await takeResumePosition();
      if (!mounted.current) return;
      if (ended) await player.seekTo(0);
      else if (resumeAt && currentTime < 1 && (!duration || resumeAt < duration)) await player.seekTo(resumeAt);
      if (!mounted.current) return;
      player.play();
      showOnLockScreen();
    } catch {
      if (mounted.current) setActionError(true);
    } finally {
      pendingPlay.current = false;
      if (mounted.current) setPreparing(false);
    }
  }

  // Lock-screen, Control Center, notification and headphone controls (#498).
  function showOnLockScreen() {
    if (lockScreen.current) return;
    try {
      player.setActiveForLockScreen(true, { title, artist: "CITYWALK" }, { showSeekBackward: true, showSeekForward: true });
      lockScreen.current = true;
    } catch { /* lock-screen controls are optional; playback continues */ }
  }

  async function seekTo(seconds: number) {
    resume.current = undefined;
    const target = Math.min(Math.max(seconds, 0), duration || Math.max(seconds, 0));
    try { await player.seekTo(target); } catch { /* the next status update reports the real position */ }
  }

  function changeSpeed() {
    const next = AUDIO_SPEEDS[(AUDIO_SPEEDS.indexOf(rate as (typeof AUDIO_SPEEDS)[number]) + 1) % AUDIO_SPEEDS.length] ?? 1;
    try { player.setPlaybackRate(next); setRate(next); } catch { /* keep the current rate */ }
  }

  const canSeek = status.isLoaded && duration > 0 && !status.error;
  const [trackWidth, setTrackWidth] = useState(0);
  // Drag anywhere on the bar. Its children ignore touches, so locationX is relative to the bar.
  const timeAt = (event: GestureResponderEvent) =>
    trackWidth > 0 ? Math.min(Math.max(event.nativeEvent.locationX / trackWidth, 0), 1) * duration : 0;

  if (status.error || actionError) {
    return <View><StatusMessage>{messages.audioUnavailable}</StatusMessage><PrimaryButton label={messages.retry} tone="secondary" onPress={retry} /></View>;
  }

  const busy = preparing || !status.isLoaded || status.isBuffering;
  const actionLabel = ended
    ? messages.replayAudio
    : status.playing
      ? messages.pauseAudio
      : messages.playAudio;
  const shownTime = dragTime ?? currentTime;
  const progress = duration > 0 ? Math.min(shownTime / duration, 1) : 0;
  const speedLabel = `${formatRate(rate, locale)}×`;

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
          if (!canSeek) return;
          const delta = event.nativeEvent.actionName === "increment" ? AUDIO_SKIP_SECONDS : event.nativeEvent.actionName === "decrement" ? -AUDIO_SKIP_SECONDS : 0;
          if (delta) void seekTo(currentTime + delta);
        }}
        onLayout={(event) => setTrackWidth(event.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => canSeek}
        onMoveShouldSetResponder={() => canSeek}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(event) => setDragTime(timeAt(event))}
        onResponderMove={(event) => setDragTime(timeAt(event))}
        onResponderRelease={(event) => { const target = timeAt(event); setDragTime(undefined); void seekTo(target); }}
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
          onPress={() => void seekTo(currentTime - AUDIO_SKIP_SECONDS)}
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
            leadingIcon={<NativeIcon ios={status.playing ? "pause.fill" : "play.fill"} android={status.playing ? "pause" : "play_arrow"} color={colors.violet} size={19} />}
            onPress={() => void togglePlayback()}
            tone="secondary"
          />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={messages.skipForwardAudio}
          accessibilityState={{ disabled: !canSeek }}
          disabled={!canSeek}
          hitSlop={8}
          onPress={() => void seekTo(currentTime + AUDIO_SKIP_SECONDS)}
          style={({ pressed }) => [styles.iconButton, pressed && styles.pressed, !canSeek && styles.disabled]}
        >
          <NativeIcon ios="goforward.15" android="fast_forward" color={colors.violet} size={22} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={messages.audioSpeed.replace("{speed}", speedLabel)}
          accessibilityState={{ disabled: !status.isLoaded }}
          disabled={!status.isLoaded}
          hitSlop={8}
          onPress={changeSpeed}
          style={({ pressed }) => [styles.speedButton, pressed && styles.pressed, !status.isLoaded && styles.disabled]}
        >
          <AppText variant="caption" style={styles.speedText}>{speedLabel}</AppText>
        </Pressable>
      </View>
    </Card>
  );
}

function formatRate(rate: number, locale: string): string {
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
