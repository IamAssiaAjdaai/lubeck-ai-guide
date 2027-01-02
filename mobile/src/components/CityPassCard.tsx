import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { StyleSheet, View } from "react-native";
import { t } from "@citywalk/i18n";
import { colors, radius, spacing } from "../design/tokens";
import { nativeTextBlock } from "../design/rtlPresentation";
import { nativeAuthClient } from "../lib/auth/client";
import { cityUnlockPreviewEnabled, revenueCatCityPassEnabled } from "../lib/cityUnlock";
import { cityPassEndLabel, readCityUnlockAccess } from "../lib/cityUnlockAccess";
import { useNativeLocale } from "../localization/LocaleProvider";
import { CityPassBadge } from "./CityPassBadge";
import { CityUnlockGate } from "./CityUnlockGate";
import { AppText, PrimaryButton } from "./ui";

/** The City Pass in a fixed place: what it is, or when the traveler's pass ends. */
export function CityPassCard({ citySlug, cityName }: { citySlug: string; cityName: string }) {
  return cityUnlockPreviewEnabled() || (revenueCatCityPassEnabled() && citySlug === "lubeck")
    ? <OnSaleCityPassCard citySlug={citySlug} cityName={cityName} /> : null;
}

function OnSaleCityPassCard({ citySlug, cityName }: { citySlug: string; cityName: string }) {
  const { locale, direction } = useNativeLocale();
  const { data: session } = nativeAuthClient.useSession();
  const userId = session?.user.id;
  const [pass, setPass] = useState<{ userId: string; expiresAt?: number }>();
  const [checks, setChecks] = useState(0);
  useFocusEffect(useCallback(() => {
    if (!userId) return;
    let current = true;
    void readCityUnlockAccess(citySlug, userId).then((access) => {
      if (current) setPass(access.active ? { userId, expiresAt: access.expiresAt } : undefined);
    }, () => undefined);
    return () => { current = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `checks` asks again after a purchase
  }, [checks, citySlug, userId]));
  const active = pass && pass.userId === userId ? pass : undefined;
  return <View testID="city-pass-card" style={[styles.card, active && styles.cardOwned, nativeTextBlock(direction)]}>
    <CityPassBadge ownedLabel={active ? t(locale, "profile.passActive") : undefined} />
    <AppText variant="heading" style={styles.onDark}>{t(locale, "unlock.title", { city: cityName })}</AppText>
    <AppText style={styles.onDarkMuted}>{active?.expiresAt === undefined
      ? t(locale, "unlock.subtitle", { city: cityName })
      : cityPassEndLabel(active.expiresAt, locale)}</AppText>
    {active ? null : <CityUnlockGate citySlug={citySlug} cityName={cityName}>{(authorize) =>
      <PrimaryButton tone="secondary" label={t(locale, "cityPass.get")} onPress={() => void authorize().then((allowed) => { if (allowed) setChecks((value) => value + 1); })} />
    }</CityUnlockGate>}
  </View>;
}

const styles = StyleSheet.create({
  // Dark navy card: the pass stands out from the white cards around it.
  card: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, backgroundColor: "#0E2D5E" },
  cardOwned: { borderWidth: 2, borderColor: colors.success },
  onDark: { color: colors.surface },
  onDarkMuted: { color: "#D6E4F7" },
});
