import { useEffect } from "react";
import { Link } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import type { PublicPlaceCard } from "../lib/api/contracts";
import { colors, radius, spacing } from "../design/tokens";
import { citywalkApi } from "../lib/api/instance";
import { formatAudioTime } from "../lib/audio";
import { useNarration } from "../lib/narration/NarrationProvider";
import { selectExactLocaleAudio } from "../lib/releasePhotography";
import { useNativeLocale } from "../localization/LocaleProvider";
import { NativeIcon } from "./NativeIcon";

type Labels = Readonly<{
  progress: string; previous: string; next: string; details: string; pause: string;
}>;

/**
 * Compact control dock pinned under a running curated walk: step back, narration,
 * stop info, next stop and pause. Audio plays through the app-wide narration player,
 * so it keeps going when the traveler leaves this screen.
 */
export function WalkDock({ citySlug, place, name, labels, canAudio, busy, canGoBack, onPrevious, onNext, onPause }: Readonly<{
  citySlug: string; place: PublicPlaceCard; name: string; labels: Labels; canAudio: boolean;
  busy: boolean; canGoBack: boolean; onPrevious(): void; onNext(): void; onPause(): void;
}>) {
  const { locale, messages, direction } = useNativeLocale();
  const narration = useNarration();
  const audio = selectExactLocaleAudio(place.media, locale);
  const source = audio ? citywalkApi.resolveUrl(audio.url) : undefined;
  const { attachView } = narration;
  // The dock is this stop's player, so the global mini-player stays hidden meanwhile.
  useEffect(() => (source && canAudio ? attachView(source) : undefined), [attachView, source, canAudio]);
  const active = Boolean(source) && narration.track?.source === source;
  const playing = active && narration.playing;
  const loading = Boolean(source) && (narration.preparingSource === source || (active && narration.loading && !playing));
  const progress = active && narration.duration > 0 ? Math.min(narration.currentTime / narration.duration, 1) : 0;
  const href = { pathname: "/city/[citySlug]/place/[placeSlug]", params: { citySlug, placeSlug: place.slug } } as const;
  const play = () => {
    if (!audio || !source) return;
    void narration.toggle({
      source, title: `${name} ${messages.audioGuide}`, durationSeconds: audio.durationSeconds,
      assetLocale: audio.locale, href: `/city/${citySlug}/place/${place.slug}`,
      partnerStop: place.partner ? { citySlug, placeSlug: place.slug } : undefined,
    });
  };
  const audioLabel = playing ? messages.pauseAudio : messages.playAudio;
  return <View style={[styles.dock, { direction }]}>
    <View pointerEvents="none" style={styles.track}><View style={[styles.fill, { width: `${progress * 100}%` }]} /></View>
    <View style={styles.text}>
      <Text style={styles.meta} numberOfLines={1}>
        {labels.progress}{active && narration.duration > 0 ? ` · ${formatAudioTime(narration.currentTime)} / ${formatAudioTime(narration.duration)}` : ""}
      </Text>
      <Text style={styles.name} numberOfLines={1}>{name}</Text>
    </View>
    <View style={styles.row}>
      <Round label={labels.previous} icon={["chevron.left", "chevron_left"]} disabled={busy || !canGoBack} onPress={onPrevious} />
      {/* The slot is always there so the row keeps its shape; it is greyed out without audio. */}
      {audio && canAudio
        ? <Round label={`${audioLabel}: ${name}`} icon={playing ? ["pause.fill", "pause"] : ["headphones", "headphones"]} tone="violet" disabled={loading} onPress={play} />
        : <Round label={messages.audioUnavailable} icon={["headphones", "headphones"]} disabled />}
      <Link href={href} push asChild>
        <Round label={labels.details} icon={["info.circle", "info"]} />
      </Link>
      <Round label={labels.next} icon={["forward.fill", "skip_next"]} tone="primary" disabled={busy} onPress={onNext} />
      <Round label={labels.pause} icon={["pause.circle", "pause_circle"]} disabled={busy} onPress={onPause} />
    </View>
  </View>;
}

function Round({ label, icon, tone, disabled, onPress }: Readonly<{
  label: string; icon: readonly [string, string]; tone?: "primary" | "violet"; disabled?: boolean; onPress?(): void;
}>) {
  const filled = tone !== undefined;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: Boolean(disabled) }}
    disabled={disabled} hitSlop={4} onPress={onPress}
    style={({ pressed }) => [styles.round, tone === "primary" && styles.primary, tone === "violet" && styles.violet, pressed && styles.pressed, disabled && styles.disabled]}>
    <NativeIcon ios={icon[0] as never} android={icon[1] as never} size={22} color={filled ? colors.surface : colors.primary} />
  </Pressable>;
}

const styles = StyleSheet.create({
  dock: { gap: spacing.xs },
  track: { backgroundColor: colors.primarySoft, height: 3, borderRadius: 2 },
  fill: { backgroundColor: colors.violet, height: "100%" },
  text: { gap: 2, minWidth: 0, paddingTop: spacing.xs },
  meta: { color: colors.primary, fontSize: 13, fontWeight: "600" },
  name: { color: colors.text, fontSize: 17, fontWeight: "600" },
  row: { alignItems: "center", flexDirection: "row", justifyContent: "space-between", paddingBottom: spacing.xs },
  round: { alignItems: "center", backgroundColor: colors.primarySoft, borderRadius: radius.pill, height: 48, justifyContent: "center", width: 48 },
  primary: { backgroundColor: colors.primary, width: 64 },
  violet: { backgroundColor: colors.violet },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.4 },
});
