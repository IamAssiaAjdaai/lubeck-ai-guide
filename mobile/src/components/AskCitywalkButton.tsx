import { usePathname, useRouter } from "expo-router";
import { Pressable, StyleSheet } from "react-native";
import { walkCopy } from "@citywalk/traveler-core/walkCopy";
import { colors, radius, shadows, spacing } from "../design/tokens";
import { citywalkBrand } from "../design/brand";
import { cityAssistantRoute } from "../lib/cityAssistant";
import { useSelectedCity } from "../lib/tabNavigation";
import { useNativeLocale } from "../localization/LocaleProvider";
import { NativeIcon } from "./NativeIcon";

/** Space a scrolling screen leaves at its end, so the button never hides its last item. */
export const ASK_BUTTON_CLEARANCE = 88;

/** Opens the AI guide of the traveler's city from any main screen. */
export function AskCitywalkButton() {
  const { locale, direction } = useNativeLocale();
  const router = useRouter();
  const path = usePathname();
  const selectedCity = useSelectedCity();
  // Account forms keep the traveler on the form.
  if (path?.startsWith("/account")) return null;
  const label = walkCopy(locale).ask;
  return <Pressable testID="ask-citywalk" accessibilityRole="button" accessibilityLabel={label}
    onPress={() => router.navigate(cityAssistantRoute(selectedCity))}
    style={({ pressed }) => [styles.button, direction === "rtl" ? { left: spacing.md } : { right: spacing.md }, pressed && { opacity: 0.85 }]}>
    <NativeIcon ios="sparkles" android="auto_awesome" size={26} color={colors.surface} />
  </Pressable>;
}

const styles = StyleSheet.create({
  button: {
    position: "absolute", bottom: spacing.md, width: 56, height: 56, alignItems: "center", justifyContent: "center",
    borderRadius: radius.pill, backgroundColor: citywalkBrand.colors.navy, ...shadows.card,
  },
});
