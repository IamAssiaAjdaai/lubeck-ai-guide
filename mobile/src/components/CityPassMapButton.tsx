import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { StyleSheet } from "react-native";
import { t } from "@citywalk/i18n";
import { colors, radius, spacing } from "../design/tokens";
import { nativeAuthClient } from "../lib/auth/client";
import { cityUnlockPreviewEnabled, revenueCatCityPassEnabled } from "../lib/cityUnlock";
import { readCityUnlockAccess } from "../lib/cityUnlockAccess";
import { useNativeLocale } from "../localization/LocaleProvider";
import { CityUnlockGate } from "./CityUnlockGate";
import { NativeIcon } from "./NativeIcon";
import { AppText, PressableSurface } from "./ui";

/** Small City Pass entry that stays above the map. Hidden where the pass is not sold or already active. */
export function CityPassMapButton({ citySlug, cityName }: { citySlug: string; cityName: string }) {
  return cityUnlockPreviewEnabled() || (revenueCatCityPassEnabled() && citySlug === "lubeck")
    ? <Button citySlug={citySlug} cityName={cityName} /> : null;
}

function Button({ citySlug, cityName }: { citySlug: string; cityName: string }) {
  const { locale } = useNativeLocale();
  const { data: session } = nativeAuthClient.useSession();
  const userId = session?.user.id;
  const [activeFor, setActiveFor] = useState<string>();
  const [checks, setChecks] = useState(0);
  useFocusEffect(useCallback(() => {
    if (!userId) return;
    let current = true;
    void readCityUnlockAccess(citySlug, userId).then(access => { if (current) setActiveFor(access.active ? userId : undefined); }, () => undefined);
    return () => { current = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `checks` asks again after a purchase
  }, [checks, citySlug, userId]));
  if (userId && activeFor === userId) return null;
  return <CityUnlockGate citySlug={citySlug} cityName={cityName}>{authorize =>
    <PressableSurface testID="city-pass-map-button" accessibilityRole="button" accessibilityLabel={t(locale, "cityPass.get")}
      onPress={() => void authorize().then(allowed => { if (allowed) setChecks(value => value + 1); })} style={styles.pill}>
      <NativeIcon ios="crown.fill" android="workspace_premium" size={16} color={colors.surface} />
      <AppText variant="label" style={styles.label}>City Pass</AppText>
    </PressableSurface>}</CityUnlockGate>;
}

const styles = StyleSheet.create({
  pill: { alignSelf: "flex-start", minHeight: 44, flexDirection: "row", alignItems: "center", gap: spacing.xs, paddingHorizontal: spacing.md, borderRadius: radius.pill, backgroundColor: colors.text },
  label: { color: colors.surface },
});
