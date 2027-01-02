import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type PropsWithChildren } from "react";

import { useNativeLocale } from "../../localization/LocaleProvider";
import { registerAudioDiagnosticPlayer } from "../audioDiagnostics";
import { loadAudioResumePosition, saveAudioResumePosition } from "../audioResume";
import { onHeadphonesUnplugged } from "../headphoneUnplug";
import { countPartnerListen, type PartnerStop } from "../partnerListenCounts";
import { subscribeNarrationRelease } from "../curatedProgressStorage";
import { narrationAudioSessionState, prepareNarrationAudio } from "../narrationAudioSession";

export const AUDIO_SKIP_SECONDS = 15;
/** Tapping the speed control cycles through these rates (#498). */
export const AUDIO_SPEEDS = [1, 1.25, 1.5, 2, 0.75] as const;
const RESUME_SAVE_INTERVAL_SECONDS = 15;

/** One narration the traveler can play. `href` opens its place again from the mini-player. */
export type NarrationTrack = Readonly<{
  source: string;
  headers?: Record<string, string>;
  title: string;
  durationSeconds?: number;
  assetLocale?: string;
  href?: string;
  /** Set for partner stops only: plays count in the partner's anonymous totals (#495). */
  partnerStop?: PartnerStop;
}>;

export type Narration = Readonly<{
  track?: NarrationTrack;
  /** Source whose Play is being prepared (session setup, resume lookup, replace). */
  preparingSource?: string;
  playing: boolean;
  loading: boolean;
  error: boolean;
  ended: boolean;
  canSeek: boolean;
  currentTime: number;
  duration: number;
  rate: number;
  /** A full player for the active track is on screen, so the mini-player stays hidden. */
  hasView: boolean;
  toggle(track: NarrationTrack): Promise<void>;
  seekTo(seconds: number): Promise<void>;
  changeSpeed(): void;
  retry(): void;
  stop(): void;
  attachView(source: string): () => void;
}>;

const NarrationContext = createContext<Narration | undefined>(undefined);

export function useNarration(): Narration {
  const narration = useContext(NarrationContext);
  if (!narration) throw new Error("useNarration must be used inside NarrationProvider");
  return narration;
}

/**
 * One app-wide narration player (#498). It lives above navigation, so narration keeps
 * playing when the traveler leaves the place screen, and the mini-player can control it.
 */
export function NarrationProvider({ children }: PropsWithChildren) {
  const { locale } = useNativeLocale();
  const player = useAudioPlayer(null, { updateInterval: 500 });
  const status = useAudioPlayerStatus(player);
  const [track, setTrack] = useState<NarrationTrack>();
  const [preparingSource, setPreparingSource] = useState<string>();
  const [actionError, setActionError] = useState(false);
  const [rate, setRate] = useState<number>(1);
  const [views, setViews] = useState<Readonly<Record<string, number>>>({});
  const pendingPlay = useRef(false);
  const loadedSource = useRef<string | undefined>(undefined);
  const lockScreen = useRef(false);
  const lastSaved = useRef(0);
  const counted = useRef({ play: false, complete: false });

  const duration = track ? positive(status.duration) ?? positive(track.durationSeconds) ?? 0 : 0;
  const currentTime = track ? Math.min(Math.max(status.currentTime, 0), duration || Infinity) : 0;
  const ended = Boolean(track) && (status.didJustFinish || (duration > 0 && currentTime >= duration - 0.25));
  const error = Boolean(track) && (Boolean(status.error) || actionError);
  const canSeek = Boolean(track) && status.isLoaded && duration > 0 && !error;

  useEffect(() => track ? registerAudioDiagnosticPlayer(player, {
    source: track.source, requestedLocale: locale, assetLocale: track.assetLocale,
    sample: () => ({ ...player.currentStatus, muted: player.muted, volume: player.volume, sessionSetup: narrationAudioSessionState() }),
  }) : undefined, [player, track, locale]);

  // The narration must not continue on the speaker when headphones are unplugged.
  const hasTrack = Boolean(track);
  useEffect(() => hasTrack ? onHeadphonesUnplugged(() => {
    try { player.pause(); } catch { /* already stopped */ }
  }) : undefined, [player, hasTrack]);

  // Once per started narration, however often it is paused, repeated or retried.
  useEffect(() => {
    if (!track?.partnerStop) return;
    const event = status.playing ? "play" : ended && counted.current.play ? "complete" : undefined;
    if (!event || counted.current[event]) return;
    counted.current[event] = true;
    countPartnerListen(track.partnerStop, event, track.assetLocale ?? locale);
  }, [track, status.playing, ended, locale]);

  // Remember where the traveler is: on pause and every few seconds while playing.
  // A finished narration starts over next time.
  useEffect(() => {
    if (!track) return;
    if (ended) { lastSaved.current = 0; void saveAudioResumePosition(track.source, 0, duration); return; }
    if (currentTime <= 0) return;
    if (!status.playing || Math.abs(currentTime - lastSaved.current) >= RESUME_SAVE_INTERVAL_SECONDS) {
      lastSaved.current = currentTime;
      void saveAudioResumePosition(track.source, currentTime, duration);
    }
  }, [track, status.playing, currentTime, duration, ended]);

  // Lock-screen, Control Center, notification and headphone controls.
  function showOnLockScreen(next: NarrationTrack) {
    const metadata = { title: next.title, artist: "CITYWALK" };
    try {
      if (lockScreen.current) player.updateLockScreenMetadata(metadata);
      else {
        player.setActiveForLockScreen(true, metadata, { showSeekBackward: true, showSeekForward: true });
        lockScreen.current = true;
      }
    } catch { /* lock-screen controls are optional; playback continues */ }
  }

  async function toggle(next: NarrationTrack) {
    if (pendingPlay.current) return;
    const loaded = loadedSource.current === next.source;
    if (loaded && status.playing) {
      player.pause();
      return;
    }
    pendingPlay.current = true;
    setActionError(false);
    setPreparingSource(next.source);
    try {
      await prepareNarrationAudio();
      if (!loaded) {
        if (track && currentTime > 0 && !ended) void saveAudioResumePosition(track.source, currentTime, duration);
        const resumeAt = await loadAudioResumePosition(next.source).catch(() => undefined);
        player.replace({ uri: next.source, ...(next.headers ? { headers: next.headers } : {}) });
        loadedSource.current = next.source;
        lastSaved.current = 0;
        if (track?.source !== next.source) counted.current = { play: false, complete: false };
        setTrack(next);
        if (rate !== 1) player.setPlaybackRate(rate);
        if (resumeAt && (!positive(next.durationSeconds) || resumeAt < next.durationSeconds!)) await player.seekTo(resumeAt);
      } else if (ended) {
        await player.seekTo(0);
      }
      player.play();
      showOnLockScreen(next);
    } catch {
      setTrack(next);
      setActionError(true);
    } finally {
      pendingPlay.current = false;
      setPreparingSource(undefined);
    }
  }

  async function seekTo(seconds: number) {
    if (!track) return;
    const target = Math.min(Math.max(seconds, 0), duration || Math.max(seconds, 0));
    try { await player.seekTo(target); } catch { /* the next status update reports the real position */ }
  }

  function changeSpeed() {
    const next = AUDIO_SPEEDS[(AUDIO_SPEEDS.indexOf(rate as (typeof AUDIO_SPEEDS)[number]) + 1) % AUDIO_SPEEDS.length] ?? 1;
    try { player.setPlaybackRate(next); setRate(next); } catch { /* keep the current rate */ }
  }

  function retry() {
    if (!track) return;
    loadedSource.current = undefined;
    void toggle(track);
  }

  function stop() {
    if (track && currentTime > 0 && !ended) void saveAudioResumePosition(track.source, currentTime, duration);
    try { player.pause(); } catch { /* already stopped */ }
    if (lockScreen.current) {
      try { player.clearLockScreenControls(); } catch { /* already cleared */ }
      lockScreen.current = false;
    }
    loadedSource.current = undefined;
    setActionError(false);
    setTrack(undefined);
  }

  // A walk that moves on, pauses or gives way to another takes its narration with it.
  useEffect(() => subscribeNarrationRelease(href => { if (href === undefined || track?.href === href) stop(); }));

  const attachView = useCallback((source: string) => {
    setViews(current => ({ ...current, [source]: (current[source] ?? 0) + 1 }));
    return () => setViews(current => {
      const { [source]: count = 1, ...rest } = current;
      return count > 1 ? { ...rest, [source]: count - 1 } : rest;
    });
  }, []);

  const value: Narration = {
    track, preparingSource, error, ended, canSeek, currentTime, duration, rate,
    playing: Boolean(track) && status.playing,
    loading: Boolean(track) && (!status.isLoaded || status.isBuffering),
    hasView: Boolean(track && views[track.source]),
    toggle, seekTo, changeSpeed, retry, stop, attachView,
  };
  return <NarrationContext.Provider value={value}>{children}</NarrationContext.Provider>;
}

function positive(value: number | undefined): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : undefined;
}
