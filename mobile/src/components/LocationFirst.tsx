import { Link, router } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { colors, spacing } from "../design/tokens";
import { nativeCityName } from "../lib/displayNames";
import { requestForegroundLocation } from "../lib/location";
import { expoForegroundLocationAdapter } from "../lib/location.expo";
import { locationFirstCopy } from "../lib/locationFirstCopy";
import { cityAtLocation, type LocatedCity } from "../lib/nearestCity";
import { onboardingLifecycle } from "../lib/onboardingLifecycle";
import { useNativeLocale } from "../localization/LocaleProvider";
import { NativeIcon } from "./NativeIcon";
import { AppText, PrimaryButton, Screen } from "./ui";

/** First launch: one question. The answer opens the traveler's city, never an empty page. */
export function LocationFirst({ onChooseCity }: { onChooseCity: () => void }) {
  const { locale, direction } = useNativeLocale();
  const copy = locationFirstCopy[locale];
  const [busy, setBusy] = useState(false);
  const [denied, setDenied] = useState(false);
  const [elsewhere, setElsewhere] = useState<LocatedCity>();
  const fill = (text: string, city: string) => text.replace("{city}", city);

  async function locate() {
    setBusy(true); setDenied(false);
    try {
      const result = await requestForegroundLocation(expoForegroundLocationAdapter);
      if (result.status !== "available") { setDenied(true); return; }
      const city = cityAtLocation({ lat: result.location.latitude, lng: result.location.longitude });
      if (city?.available) { await onboardingLifecycle.setCity(city.slug); router.replace({ pathname: "/city/[citySlug]", params: { citySlug: city.slug } }); return; }
      if (city) { setElsewhere(city); return; }
      onChooseCity();
    } catch { setDenied(true); } finally { setBusy(false); }
  }

  return <Screen brand={false} navigation={false} ask={false}>
    <View style={[styles.box, { direction }]}>
      <NativeIcon ios="location.fill" android="near_me" size={40} color={colors.primary} />
      {elsewhere ? <>
        <AppText accessibilityRole="header" variant="screenTitle">{fill(copy.youAreIn, nativeCityName(elsewhere.slug, elsewhere.name, locale))}</AppText>
        <AppText style={styles.muted}>{fill(copy.comingSoon, nativeCityName(elsewhere.slug, elsewhere.name, locale))}</AppText>
        <Link href={{ pathname: "/city/[citySlug]", params: { citySlug: "lubeck" } }} asChild>
          <PrimaryButton label={fill(copy.viewCity, nativeCityName("lubeck", "Lübeck", locale))} onPress={() => void onboardingLifecycle.setCity("lubeck")} />
        </Link>
        <PrimaryButton tone="secondary" label={copy.otherCity} onPress={onChooseCity} />
      </> : <>
        <AppText accessibilityRole="header" variant="screenTitle">{copy.title}</AppText>
        <AppText style={styles.muted}>{busy ? copy.locating : copy.subtitle}</AppText>
        {denied ? <AppText accessibilityLiveRegion="polite" style={styles.muted}>{copy.denied}</AppText> : null}
        <PrimaryButton label={copy.use} busy={busy} onPress={() => void locate()} />
        <PrimaryButton tone="secondary" label={copy.choose} onPress={onChooseCity} />
      </>}
    </View>
  </Screen>;
}
const styles = StyleSheet.create({
  box: { flex: 1, justifyContent: "center", gap: spacing.md, paddingVertical: spacing.xxl },
  muted: { color: colors.textMuted },
});
