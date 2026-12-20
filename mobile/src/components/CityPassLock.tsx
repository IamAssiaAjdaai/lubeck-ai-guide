import { useCallback } from "react";
import { StyleSheet, View } from "react-native";
import { t } from "@citywalk/i18n";
import { colors, radius, spacing } from "../design/tokens";
import { nativeTextBlock } from "../design/rtlPresentation";
import { useCityPassContent, type CityPassContentState } from "../hooks/useCityPassContent";
import { loadCityPassAudio } from "../lib/cityPassContent";
import { cityUnlockPreviewEnabled, revenueCatCityPassEnabled } from "../lib/cityUnlock";
import { useNativeLocale } from "../localization/LocaleProvider";
import { CityPassBadge } from "./CityPassBadge";
import { CityUnlockGate } from "./CityUnlockGate";
import { NativeAudioPlayer } from "./NativeAudioPlayer";
import { AppText, PrimaryButton } from "./ui";

/** Shown in place of content the server keeps for City Pass holders. */
export function CityPassLock({ citySlug, cityName, kind, status, onRefresh }: {
  citySlug: string; cityName: string; kind: "walk" | "audio";
  status: Exclude<CityPassContentState<unknown>["status"], "ready">; onRefresh(): Promise<void>;
}) {
  const { locale, direction, messages } = useNativeLocale();
  const canBuy = cityUnlockPreviewEnabled() || (revenueCatCityPassEnabled() && citySlug === "lubeck");
  return <View testID={`city-pass-locked-${kind}`} style={[styles.card, nativeTextBlock(direction)]}>
    <CityPassBadge />
    <AppText>{status === "loading" ? t(locale, "loading.account")
      : status === "error" ? t(locale, "unlock.states.access_unavailable")
      : t(locale, kind === "walk" ? "cityPass.walkLocked" : "cityPass.audioLocked")}</AppText>
    {status === "error" ? <PrimaryButton compact tone="secondary" label={messages.retry} onPress={() => void onRefresh()} /> : null}
    {status !== "locked" ? null : !canBuy
      ? <AppText variant="metadata" style={styles.muted}>{t(locale, "cityPass.unavailable")}</AppText>
      : <CityUnlockGate citySlug={citySlug} cityName={cityName}>{(authorize) =>
        <PrimaryButton label={t(locale, "cityPass.get")} onPress={() => void authorize().then((allowed) => allowed ? onRefresh() : undefined)} />
      }</CityUnlockGate>}
  </View>;
}

export function CityPassAudio({ citySlug, cityName, placeSlug, title }: {
  citySlug: string; cityName: string; placeSlug: string; title: string;
}) {
  const { locale } = useNativeLocale();
  const { state, refresh } = useCityPassContent(
    useCallback(() => loadCityPassAudio(citySlug, placeSlug, locale), [citySlug, placeSlug, locale]));
  return state.status === "ready"
    ? <NativeAudioPlayer source={state.content.url} headers={state.content.headers} title={title}
        durationSeconds={state.content.durationSeconds} assetLocale={locale} href={`/city/${citySlug}/place/${placeSlug}`} />
    : <CityPassLock citySlug={citySlug} cityName={cityName} kind="audio" status={state.status} onRefresh={refresh} />;
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm, padding: 16, borderRadius: radius.sm, borderWidth: 1, borderColor: "#D6E5ED", backgroundColor: colors.surface },
  muted: { color: colors.textMuted },
});
