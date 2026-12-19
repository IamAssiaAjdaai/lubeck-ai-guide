import type { PracticalKind } from "../../../packages/traveler-core/src/practicalInfo";
import { t as translate } from "@citywalk/i18n";
import { StyleSheet, View } from "react-native";

import { nativeRowStyle } from "../design/rtlPresentation";
import { colors, radius } from "../design/tokens";
import { practicalKindIcons, practicalKindLabel } from "../lib/practicalPresentation";
import { useNativeLocale } from "../localization/LocaleProvider";
import { NativeIcon } from "./NativeIcon";
import { AppText } from "./ui";

/** Must-see and practical-service badges; renders nothing for ordinary sights. */
export function PlaceBadges({ mustSee, practicalKind }: Readonly<{ mustSee?: boolean; practicalKind?: PracticalKind }>) {
  const { locale, direction } = useNativeLocale();
  if (!mustSee && !practicalKind) return null;
  return (
    <View style={[styles.row, nativeRowStyle(direction)]}>
      {mustSee ? (
        <View style={[styles.badge, styles.mustSee, nativeRowStyle(direction)]}>
          <NativeIcon ios="star.fill" android="star" color={colors.warning} size={13} />
          <AppText variant="caption" style={[styles.label, styles.mustSeeLabel]}>{translate(locale, "practical.mustSee")}</AppText>
        </View>
      ) : null}
      {practicalKind ? (
        <View style={[styles.badge, styles.service, nativeRowStyle(direction)]}>
          <NativeIcon {...practicalKindIcons[practicalKind]} color={colors.text} size={13} />
          <AppText variant="caption" style={styles.label}>{practicalKindLabel(locale, practicalKind)}</AppText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexWrap: "wrap", gap: 6 },
  badge: { alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill },
  mustSee: { backgroundColor: colors.warningSoft },
  service: { backgroundColor: colors.tealSoft },
  label: { color: colors.text, flexShrink: 1, fontWeight: "600" },
  mustSeeLabel: { color: colors.warning },
});
