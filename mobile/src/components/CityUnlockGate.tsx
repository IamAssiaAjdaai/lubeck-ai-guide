import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Modal, Platform, StyleSheet, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { t } from "@citywalk/i18n";
import { CITYWALK_GUIDE_DAILY_LIMITS, getCityUnlockProduct } from "@citywalk/traveler-core";
import { nativeAuthClient } from "../lib/auth/client";
import { CityUnlockController, cityUnlockPreviewEnabled, revenueCatCityPassEnabled, type UnlockSnapshot } from "../lib/cityUnlock";
import { nativeBilling } from "../lib/nativeBillingRuntime";
import { nativeCityName } from "../lib/displayNames";
import { cityPassEndLabel, readCityUnlock, readCityUnlockAccess } from "../lib/cityUnlockAccess";
import { premiumEnabled } from "../lib/revenueCatPremiumCore";
import { useNativeLocale } from "../localization/LocaleProvider";
import { NativeIcon } from "./NativeIcon";
import { AppText, PressableSurface, PrimaryButton, Screen, StatusMessage } from "./ui";
import { colors } from "../design/tokens";
import { nativeRowStyle } from "../design/rtlPresentation";
import { openCitywalkLegalDestination } from "../lib/legalLinks";

async function revenueCatBilling() {
  return (await import("../lib/revenueCatCityPass")).revenueCatCityPassBilling;
}

/** RevenueCat is opt-in until Store/dashboard acceptance is complete. Sandbox keeps the legacy direct verifier isolated. */
export function CityUnlockGate({ citySlug, cityName, children }: { citySlug: string; cityName: string; children(authorize: () => Promise<boolean>): ReactNode }) {
  const revenueCatEnabled = revenueCatCityPassEnabled() && citySlug === "lubeck";
  const sandboxEnabled = cityUnlockPreviewEnabled() && Boolean(getCityUnlockProduct(citySlug));
  return revenueCatEnabled || sandboxEnabled
    ? <PreviewCityUnlockGate key={citySlug} citySlug={citySlug} cityName={cityName}>{children}</PreviewCityUnlockGate>
    : children(async () => true);
}
function AuthorizedContent({ children, authorize }: { children(authorize: () => Promise<boolean>): ReactNode; authorize(): Promise<boolean> }) {
  return children(authorize);
}
export function PreviewCityUnlockGate({ citySlug, cityName, children }: { citySlug: string; cityName: string; children(authorize: () => Promise<boolean>): ReactNode }) {
  const { locale, direction } = useNativeLocale();
  const city = nativeCityName(citySlug, cityName, locale);
  const copy = (key: Parameters<typeof t>[1], values: Record<string, string> = {}) => t(locale, key, { city, ...values });
  const { data: session, isPending } = nativeAuthClient.useSession();
  const account = session?.user.id;
  const useRevenueCat = revenueCatCityPassEnabled();
  const [visible, setVisible] = useState(false);
  const [authenticating, setAuthenticating] = useState(false);
  const [checking, setChecking] = useState(false);
  const [expiresAt, setExpiresAt] = useState<number>();
  const [result, setResult] = useState<{ account?: string; snapshot: UnlockSnapshot }>({ account, snapshot: { state: "store_product_loading" } });
  const state: UnlockSnapshot = result.account === account ? result.snapshot : { state: "store_product_loading" };
  const pending = useRef<((allowed: boolean) => void) | undefined>(undefined);
  const controller = useMemo(() => new CityUnlockController(citySlug, {
    product: async id => useRevenueCat ? (await revenueCatBilling()).product(id) : nativeBilling.product(id),
    purchase: async (id, owner) => useRevenueCat ? (await revenueCatBilling()).purchase(id, owner) : nativeBilling.purchase(id, owner),
    restore: async (id, owner) => useRevenueCat ? (await revenueCatBilling()).restore(id, owner) : nativeBilling.restore(id, owner),
    verify: async (proof, owner) => useRevenueCat ? (await revenueCatBilling()).verify() : nativeBilling.verify(proof, owner),
    account: () => account,
    access: user => readCityUnlock(citySlug, user),
    ...(useRevenueCat ? { activate: async (owner: string) => (await revenueCatBilling()).activate(owner) } : {}),
  }, snapshot => setResult({ account, snapshot })), [citySlug, account, useRevenueCat]);
  useEffect(() => () => { controller.dispose(); }, [controller]);
  useEffect(() => {
    if (useRevenueCat) return () => undefined;
    return nativeBilling.subscribe(outcome => { if (visible) void controller.storeChanged(outcome); });
  }, [controller, visible, useRevenueCat]);
  useEffect(() => () => { pending.current?.(false); pending.current = undefined; }, []);
  useEffect(() => { if (visible && !isPending) void controller.load(); }, [controller, visible, isPending]);
  useFocusEffect(useCallback(() => { setAuthenticating(false); }, []));
  function close(allowed = false) {
    controller.dispose(); setVisible(false); pending.current?.(allowed); pending.current = undefined;
  }
  async function authorize() {
    // Storage's Start transition still revalidates the current plan after this resolves.
    if (pending.current || isPending) return false;
    try { if (await readCityUnlock(citySlug, account)) return true; } catch { /* show recovery in sheet */ }
    setVisible(true);
    return new Promise<boolean>(resolve => { pending.current = resolve; });
  }
  async function continueWalk() {
    if (checking) return;
    setChecking(true);
    try { if (await readCityUnlock(citySlug, account)) close(true); else await controller.load(); }
    catch { setResult({ account, snapshot: { state: "access_unavailable" } }); }
    finally { setChecking(false); }
  }
  function authenticate(entry: "sign-in" | "sign-up") {
    setAuthenticating(true);
    router.push({ pathname: "/account", params: { entry, returnToWalk: "1" } });
  }
  function openPremium() {
    close(false);
    router.push("/premium");
  }
  const busy = ["store_product_loading", "purchase_started", "restore_started", "verification_pending", "entitlement_activating"].includes(state.state);
  const owned = ["unlocked", "already_owned", "restore_success"].includes(state.state);
  useEffect(() => {
    if (!owned) return;
    let alive = true;
    // Only the date is missing if this fails; access itself is already verified.
    void readCityUnlockAccess(citySlug, account).then(access => { if (alive) setExpiresAt(access.expiresAt); }, () => undefined);
    return () => { alive = false; };
  }, [owned, citySlug, account]);
  const payOnce = { de: "72 Stunden · einmal zahlen", en: "72 hours · pay once", da: "72 timer · betal én gang", es: "72 horas · pago único", nl: "72 uur · eenmalig betalen", sv: "72 timmar · betala en gång", ar: "72 ساعة · دفعة واحدة" }[locale];
  const legalRow = <View style={[styles.legal, nativeRowStyle(direction)]}>
    {(["terms", "privacy"] as const).map(key => <PressableSurface key={key} accessibilityRole="link" style={styles.legalLink}
      onPress={() => void openCitywalkLegalDestination(key).catch(() => undefined)}>
      <AppText variant="caption" style={styles.legalText}>{t(locale, `legal.${key}`)}</AppText>
    </PressableSurface>)}
  </View>;
  const buying = !owned;
  // Price, buy button, restore / not now and legal links stay pinned at the bottom while the benefits scroll.
  const purchaseBar = buying ? <View testID="city-pass-purchase-bar" style={styles.bar}>
    <View style={[styles.priceRow, nativeRowStyle(direction)]}>
      <AppText style={styles.price}>{state.product?.localizedPrice ?? new Intl.NumberFormat(locale, { style: "currency", currency: "EUR" }).format(4.99)}</AppText>
      <AppText variant="caption" style={styles.muted}>{payOnce}</AppText>
    </View>
    <PrimaryButton label={state.product || !account ? t(locale, "cityPass.get") : copy("unlock.title")}
      disabled={account ? !state.product || busy || state.state === "purchase_pending" : false} busy={account ? busy : false}
      onPress={() => account ? void controller.run("purchase") : authenticate("sign-up")} />
    <View style={[styles.barLinks, nativeRowStyle(direction)]}>
      {account ? <PressableSurface accessibilityRole="button" accessibilityLabel={copy("unlock.restore")} disabled={busy} style={styles.barLink} onPress={() => void controller.run("restore")}>
        <AppText variant="label" style={styles.legalText}>{copy("unlock.restore")}</AppText>
      </PressableSurface> : <PressableSurface accessibilityRole="button" accessibilityLabel={t(locale, "profile.signIn")} style={styles.barLink} onPress={() => authenticate("sign-in")}>
        <AppText variant="label" style={styles.legalText}>{t(locale, "profile.signIn")}</AppText>
      </PressableSurface>}
      <PressableSurface accessibilityRole="button" accessibilityLabel={copy("unlock.notNow")} style={styles.barLink} onPress={() => close()}>
        <AppText variant="label" style={styles.legalText}>{copy("unlock.notNow")}</AppText>
      </PressableSurface>
    </View>
    {legalRow}
  </View> : undefined;
  return <><AuthorizedContent authorize={authorize}>{children}</AuthorizedContent><Modal visible={visible && !authenticating} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => close()}>
    <Screen navigation={false} brand={false} onBack={() => close()} footer={purchaseBar}>
      <View testID="city-pass-title-card" style={styles.titleCard}>
        <AppText accessibilityRole="header" style={styles.titleText}>{copy("unlock.title")}</AppText>
        <AppText style={styles.titleSub}>{copy("unlock.subtitle")}</AppText>
      </View>
      <View style={styles.benefits}>
        {benefits.map(({ key, ios, android }) => <View key={key} style={[styles.benefit, nativeRowStyle(direction)]}>
          <View style={[styles.benefitIcon, key === "once" && styles.benefitIconDone]}>
            <NativeIcon ios={ios} android={android} size={20} color={key === "once" ? "#008875" : colors.primary} />
          </View>
          <AppText style={styles.benefitText}>{copy(`unlock.benefits.${key}`, limits)}</AppText>
        </View>)}
      </View>
      <AppText variant="metadata" style={styles.muted}>{copy("unlock.notIncluded")}</AppText>
      {state.state === "ready" ? null : <StatusMessage><AppText accessibilityLiveRegion="polite">{copy(`unlock.states.${state.state}`)}</AppText></StatusMessage>}
      {owned ? <>
        {expiresAt === undefined ? null : <AppText variant="label">{cityPassEndLabel(expiresAt, locale)}</AppText>}
        <PrimaryButton label={copy("unlock.continue")} busy={checking} onPress={() => void continueWalk()} />
      </> : <>
        {!account ? <>
          {state.product ? <AppText variant="heading">{copy("unlock.purchase", { price: state.product.localizedPrice })}</AppText> : null}
          <AppText>{copy("unlock.account")}</AppText>
        </> : null}
        {useRevenueCat && premiumEnabled() ? (
          <PrimaryButton label={t(locale, "premium.unlock")} tone="secondary" disabled={busy} onPress={openPremium} />
        ) : null}
        {account && !buying ? <PrimaryButton compact label={copy("unlock.restore")} tone="secondary" disabled={busy} onPress={() => void controller.run("restore")} /> : null}
        {state.state === "ready" || busy ? null : <PrimaryButton compact label={copy("unlock.retry")} tone="secondary" onPress={() => void controller.load()} />}
      </>}
      {buying ? null : <PrimaryButton compact label={copy("unlock.notNow")} tone="secondary" onPress={() => close()} />}
      {buying ? null : <View style={[styles.legal, nativeRowStyle(direction)]}>
        {(["terms", "privacy"] as const).map(key => <PressableSurface key={key} accessibilityRole="link" style={styles.legalLink}
          onPress={() => void openCitywalkLegalDestination(key).catch(() => undefined)}>
          <AppText variant="caption" style={styles.legalText}>{t(locale, `legal.${key}`)}</AppText>
        </PressableSurface>)}
      </View>}
    </Screen>
  </Modal></>;
}

const benefits = [
  { key: "walks", ios: "figure.walk", android: "directions_walk" },
  { key: "audio", ios: "headphones", android: "headphones" },
  { key: "guide", ios: "sparkles", android: "auto_awesome" },
  { key: "duration", ios: "clock", android: "schedule" },
  { key: "once", ios: "checkmark", android: "check" },
] as const;
const limits = { paid: String(CITYWALK_GUIDE_DAILY_LIMITS.paid), free: String(CITYWALK_GUIDE_DAILY_LIMITS.free) };
const styles = StyleSheet.create({
  titleCard: { gap: 6, padding: 20, borderRadius: 24, backgroundColor: "#0E2D5E" },
  titleText: { color: "#FFFFFF", fontFamily: Platform.OS === "ios" ? "Georgia" : "serif", fontSize: 30, lineHeight: 36, fontWeight: "700" },
  titleSub: { color: "#D6E4F7" },
  benefitIcon: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: colors.primarySoft },
  benefitIconDone: { backgroundColor: "#E5F7F3" },
  bar: { gap: 10 },
  priceRow: { alignItems: "center", justifyContent: "space-between", gap: 8 },
  price: { color: "#09234D", fontFamily: Platform.OS === "ios" ? "Georgia" : "serif", fontSize: 30, lineHeight: 36, fontWeight: "700" },
  barLinks: { justifyContent: "space-between", gap: 12 },
  barLink: { minHeight: 44, justifyContent: "center" },
  benefits: { gap: 14 }, benefit: { alignItems: "center", gap: 12 }, benefitText: { flex: 1, minWidth: 0 },
  muted: { color: colors.textMuted },
  legal: { justifyContent: "center", gap: 20 }, legalLink: { minHeight: 44, justifyContent: "center" }, legalText: { color: colors.primary },
});
