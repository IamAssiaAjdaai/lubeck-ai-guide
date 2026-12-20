import { StyleSheet, View } from "react-native";
import { colors } from "../design/tokens";
import { nativeRowStyle } from "../design/rtlPresentation";
import { useNativeLocale } from "../localization/LocaleProvider";
import { NativeIcon } from "./NativeIcon";
import { AppText } from "./ui";

export const cityPassLabel = "City Pass";

export function CityPassBadge() {
  const { direction } = useNativeLocale();
  return <View style={[styles.badge, nativeRowStyle(direction)]}>
    <NativeIcon ios="lock.fill" android="lock" size={13} color={colors.primary} />
    <AppText variant="caption" style={styles.badgeText}>{cityPassLabel}</AppText>
  </View>;
}

const styles = StyleSheet.create({
  badge: { alignItems: "center", alignSelf: "flex-start", gap: 5, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, backgroundColor: colors.primarySoft },
  badgeText: { color: colors.primary },
});
