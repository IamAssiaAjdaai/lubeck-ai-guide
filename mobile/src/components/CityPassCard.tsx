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
  return <View testID="city-pass-card" style={[styles.card, nativeTextBlock(direction)]}>
    <CityPassBadge />
    <AppText variant="heading">{t(locale, "unlock.title", { city: cityName })}</AppText>
    <AppText>{active
      ? active.expiresAt === undefined ? t(locale, "profile.passActive") : cityPassEndLabel(active.expiresAt, locale)
      : t(locale, "unlock.subtitle", { city: cityName })}</AppText>
    {active ? null : <CityUnlockGate citySlug={citySlug} cityName={cityName}>{(authorize) =>
      <PrimaryButton label={t(locale, "cityPass.get")} onPress={() => void authorize().then((allowed) => { if (allowed) setChecks((value) => value + 1); })} />
    }</CityUnlockGate>}
  </View>;
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.sm, borderWidth: 1, borderColor: "#D6E5ED", backgroundColor: colors.surface },
});
