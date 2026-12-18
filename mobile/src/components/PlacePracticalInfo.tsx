import {
  isPracticalInfoStale,
  practicalPhoneHref,
  weeklyOpeningHours,
  type PlacePracticalInfo as PracticalInfo,
} from "../../../packages/traveler-core/src/practicalInfo";
import { t as translate } from "@citywalk/i18n";
import type { ComponentProps } from "react";
import { Linking, Platform, StyleSheet, View } from "react-native";

import { nativeRowStyle, nativeTextBlock } from "../design/rtlPresentation";
import { colors, radius, spacing } from "../design/tokens";
import { addressMapsUrl, cityWeekday, isolateLtr, websiteLabel, weekdayName } from "../lib/practicalPresentation";
import { useNativeLocale } from "../localization/LocaleProvider";
import { NativeIcon } from "./NativeIcon";
import { AppText, PressableSurface, SectionTitle } from "./ui";

type Icon = Pick<ComponentProps<typeof NativeIcon>, "ios" | "android">;

/** Practical facts from the published place (#532). Empty facts are omitted. */
export function PlacePracticalInfo({ info, verifiedAt, coordinates, timezone, now, onOpenFailed }: Readonly<{
  info?: PracticalInfo;
  verifiedAt?: string;
  coordinates: Readonly<{ lat: number; lng: number }>;
  timezone?: string;
  now: Date;
  onOpenFailed(): void;
}>) {
  const { locale, direction } = useNativeLocale();
  if (!info) return null;
  const { address, phone, website, admissionPrice, openingHours, openingHoursNote } = info;
  const today = cityWeekday(timezone, now);
  const open = (url: string) => { void Linking.openURL(url).catch(onOpenFailed); };

  const fact = (icon: Icon, label: string, value: string, url?: string) => {
    const body = (
      <>
        <NativeIcon {...icon} color={colors.primary} size={19} />
        <View style={[styles.copy, nativeTextBlock(direction)]}>
          <AppText variant="metadata" style={styles.muted}>{label}</AppText>
          <AppText style={url ? styles.link : undefined}>{value}</AppText>
        </View>
      </>
    );
    const style = StyleSheet.flatten([styles.row, nativeRowStyle(direction)]);
    return url
      ? <PressableSurface accessibilityRole="link" accessibilityLabel={`${label}: ${value}`} onPress={() => open(url)} style={style}>{body}</PressableSurface>
      : <View style={style}>{body}</View>;
  };

  return (
    <View testID="place-practical-info" style={styles.card}>
      <SectionTitle>{translate(locale, "practical.title")}</SectionTitle>
      {address ? fact({ ios: "mappin.and.ellipse", android: "place" }, translate(locale, "practical.address"), address, addressMapsUrl(Platform.OS, address, coordinates)) : null}
      {openingHours?.length || openingHoursNote ? (
        <View style={[styles.row, styles.hours, nativeRowStyle(direction)]}>
          <NativeIcon ios="clock" android="schedule" color={colors.primary} size={19} />
          <View style={[styles.copy, nativeTextBlock(direction)]}>
            <AppText variant="metadata" style={styles.muted}>{translate(locale, "practical.openingHours")}</AppText>
            {openingHours?.length ? weeklyOpeningHours(openingHours).map(({ day, spans }) => {
              const isToday = day === today;
              const name = weekdayName(locale, day);
              const hours = spans.length
                ? spans.map(({ opens, closes }) => isolateLtr(`${opens}–${closes}`)).join(locale === "ar" ? "، " : ", ")
                : translate(locale, "practical.closed");
              const dayLabel = isToday ? `${name} · ${translate(locale, "practical.today")}` : name;
              return (
                <View key={day} testID={isToday ? "opening-hours-today" : undefined} accessible accessibilityLabel={`${dayLabel}: ${hours}`}
                  style={[styles.day, nativeRowStyle(direction), isToday && styles.today]}>
                  <AppText style={[styles.dayName, isToday && styles.todayText]}>{dayLabel}</AppText>
                  <AppText style={isToday ? styles.todayText : undefined}>{hours}</AppText>
                </View>
              );
            }) : null}
            {openingHoursNote ? <AppText variant="metadata" style={styles.muted}>{openingHoursNote}</AppText> : null}
          </View>
        </View>
      ) : null}
      {admissionPrice ? fact({ ios: "ticket", android: "confirmation_number" }, translate(locale, "practical.admission"), admissionPrice) : null}
      {phone ? fact({ ios: "phone", android: "call" }, translate(locale, "practical.phone"), isolateLtr(phone), practicalPhoneHref(phone)) : null}
      {website ? fact({ ios: "globe", android: "language" }, translate(locale, "practical.website"), isolateLtr(websiteLabel(website)), website) : null}
      {verifiedAt ? (
        <AppText variant="metadata" style={styles.muted}>
          {translate(locale, "place.lastChecked")}: {new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }).format(Date.parse(verifiedAt))}
        </AppText>
      ) : null}
      {isPracticalInfoStale(verifiedAt, now) ? (
        <AppText testID="practical-info-stale" variant="metadata" style={styles.stale}>{translate(locale, "practical.mayHaveChanged")}</AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, gap: spacing.sm, padding: spacing.md },
  row: { alignItems: "center", gap: 12, minHeight: 48 },
  hours: { alignItems: "flex-start", paddingVertical: spacing.xs },
  copy: { flex: 1, gap: 2, minWidth: 0 },
  muted: { color: colors.textMuted },
  link: { color: colors.primary, textDecorationLine: "underline" },
  day: { flexWrap: "wrap", justifyContent: "space-between", columnGap: 12, paddingHorizontal: 8, paddingVertical: 4, marginHorizontal: -8, borderRadius: 8 },
  dayName: { flexShrink: 1 },
  today: { backgroundColor: colors.primarySoft },
  todayText: { fontWeight: "700" },
  stale: { color: colors.warning },
});
