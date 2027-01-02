import { StyleSheet, View } from "react-native";
import { colors } from "../design/tokens";
import { nativeRowStyle } from "../design/rtlPresentation";
import { useNativeLocale } from "../localization/LocaleProvider";
import { NativeIcon } from "./NativeIcon";
import { AppText } from "./ui";

export const cityPassLabel = "City Pass";

/** A lock while the pass is for sale; a green check with `ownedLabel` once the traveler has it. */
export function CityPassBadge({ ownedLabel }: Readonly<{ ownedLabel?: string }>) {
  const { direction } = useNativeLocale();
  const owned = ownedLabel !== undefined;
  return <View style={[styles.badge, nativeRowStyle(direction), owned && styles.owned]}>
    <NativeIcon ios={owned ? "checkmark.circle.fill" : "lock.fill"} android={owned ? "check_circle" : "lock"} size={13} color={owned ? colors.surface : colors.primary} />
    <AppText variant="caption" style={owned ? styles.ownedText : styles.badgeText}>{owned ? `${cityPassLabel} · ${ownedLabel}` : cityPassLabel}</AppText>
  </View>;
}

const styles = StyleSheet.create({
  badge: { alignItems: "center", alignSelf: "flex-start", gap: 5, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, backgroundColor: colors.primarySoft },
  badgeText: { color: colors.primary },
  owned: { backgroundColor: colors.success },
  ownedText: { color: colors.surface },
});
