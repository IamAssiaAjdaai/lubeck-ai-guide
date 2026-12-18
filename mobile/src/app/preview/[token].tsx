import { t, type TranslationKey } from "@citywalk/i18n";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Platform, StyleSheet, View } from "react-native";

import { CitywalkLoading } from "../../components/CitywalkLoading";
import { NativeIcon } from "../../components/NativeIcon";
import { AppText, EmptyState, Screen } from "../../components/ui";
import { colors, radius, spacing } from "../../design/tokens";
import { loadDraftPreview, type DraftPreviewResult } from "../../lib/api/draftPreview";
import { useNativeLocale } from "../../localization/LocaleProvider";

/**
 * One draft opened from the Admin "Preview on phone" QR (#535). Content lives
 * only in this screen's memory: nothing here can be saved, walked or asked about.
 */
export default function DraftPreviewScreen() {
  const params = useLocalSearchParams<{ token?: string | string[] }>();
  const token = Array.isArray(params.token) ? params.token[0] : params.token;
  // Keyed so scanning a second code never shows the first draft.
  return <DraftPreviewContent key={token ?? ""} token={token} />;
}

function DraftPreviewContent({ token }: Readonly<{ token?: string }>) {
  const { locale, direction } = useNativeLocale();
  const label = (key: TranslationKey) => t(locale, key);
  const [result, setResult] = useState<DraftPreviewResult | undefined>(token ? undefined : { status: "expired" });

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    void loadDraftPreview(token, { signal: controller.signal }).then((loaded) => {
      if (!controller.signal.aborted) setResult(loaded);
    });
    return () => controller.abort();
  }, [token]);

  if (!result) return <Screen navigation={false}><CitywalkLoading variant="place" /></Screen>;
  if (result.status !== "ready") {
    const expired = result.status === "expired";
    return (
      <Screen navigation={false}>
        <EmptyState
          icon={<NativeIcon ios={expired ? "clock.badge.exclamationmark" : "wifi.exclamationmark"} android={expired ? "timer_off" : "wifi_off"} color={colors.primary} size={28} />}
          title={label(expired ? "draftPreview.expiredTitle" : "errors.contentUnavailable")}
          description={label(expired ? "draftPreview.expiredDescription" : "draftPreview.unavailableDescription")}
        />
      </Screen>
    );
  }

  const { preview } = result;
  const kind = label(`draftPreview.${preview.kind}`);
  const repeatsCity = preview.kind === "city" || !preview.cityName;
  return (
    <Screen navigation={false}>
      <View accessibilityRole="alert" style={[styles.banner, { direction }]} testID="draft-preview-banner">
        <NativeIcon ios="eye" android="visibility" color={colors.warning} size={20} />
        <View style={styles.bannerText}>
          <AppText variant="label" style={styles.bannerTitle}>{label("draftPreview.banner")}</AppText>
          <AppText variant="metadata">{label("draftPreview.bannerDetail")}</AppText>
        </View>
      </View>
      <View style={styles.heading}>
        <AppText variant="metadata" style={styles.muted}>{repeatsCity ? kind : `${preview.cityName} · ${kind}`}</AppText>
        <AppText accessibilityRole="header" variant="screenTitle" style={styles.title}>{preview.title}</AppText>
        {preview.shortDescription ? <AppText style={styles.muted}>{preview.shortDescription}</AppText> : null}
      </View>
      {preview.stops.length ? (
        <View style={styles.stops}>
          {preview.stops.map((name, index) => (
            <View key={`${index}-${name}`} style={[styles.stop, { direction }]}>
              <View style={styles.number}><AppText allowFontScaling={false} style={styles.numberText}>{index + 1}</AppText></View>
              <AppText variant="label" style={styles.stopName}>{name}</AppText>
            </View>
          ))}
        </View>
      ) : null}
      {preview.sections.map(({ heading, body }) => (
        <View key={heading} style={styles.section}>
          <AppText accessibilityRole="header" variant="heading" style={styles.sectionTitle}>{heading}</AppText>
          <AppText>{body}</AppText>
        </View>
      ))}
    </Screen>
  );
}

const serif = Platform.OS === "ios" ? "Georgia" : "serif";
const styles = StyleSheet.create({
  banner: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.warningSoft },
  bannerText: { flex: 1, minWidth: 0, gap: 2 },
  bannerTitle: { color: colors.warning },
  heading: { gap: spacing.sm },
  title: { fontFamily: serif },
  muted: { color: colors.textMuted },
  stops: { gap: spacing.sm },
  stop: { minHeight: 56, padding: spacing.md, gap: spacing.md, flexDirection: "row", alignItems: "center", backgroundColor: colors.surface, borderRadius: radius.md },
  number: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  numberText: { color: "#FFFFFF", fontWeight: "600" },
  stopName: { flex: 1, minWidth: 0 },
  section: { gap: spacing.sm },
  sectionTitle: { fontFamily: serif },
});
