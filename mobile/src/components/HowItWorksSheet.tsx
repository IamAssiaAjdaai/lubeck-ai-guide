import { useEffect, useState } from "react";
import { Modal, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { colors, radius, spacing } from "../design/tokens";
import { hasSeenHowItWorks, markHowItWorksSeen } from "../lib/howItWorks";
import { howItWorksCopy } from "../lib/howItWorksCopy";
import { useReducedMotion } from "../lib/motion";
import { useNativeLocale } from "../localization/LocaleProvider";
import { NativeIcon } from "./NativeIcon";
import { AppText, PrimaryButton } from "./ui";

const icons = [
  { ios: "figure.walk", android: "directions_walk" },
  { ios: "mappin.and.ellipse", android: "place" },
  { ios: "sparkles", android: "auto_awesome" },
] as const;

/** Three short steps, shown once. Skippable at any time. */
export function HowItWorksSheet({ visible, onClose }: Readonly<{ visible: boolean; onClose: () => void }>) {
  const { locale } = useNativeLocale();
  const copy = howItWorksCopy[locale];
  const reducedMotion = useReducedMotion();
  const [index, setIndex] = useState(0);
  const last = index === copy.steps.length - 1;
  const step = copy.steps[index];
  const icon = icons[index];
  const progress = copy.progress.replace("{n}", String(index + 1)).replace("{total}", String(copy.steps.length));
  const close = () => { setIndex(0); onClose(); };

  return (
    <Modal visible={visible} transparent animationType={reducedMotion ? "none" : "fade"} onRequestClose={close}>
      <SafeAreaView style={styles.backdrop} testID="how-it-works">
        <View accessibilityViewIsModal onAccessibilityEscape={close} style={styles.card}>
          <AppText variant="metadata" style={styles.progress}>{progress}</AppText>
          <View style={styles.iconWrap}>
            <NativeIcon ios={icon.ios} android={icon.android} color={colors.primary} size={34} />
          </View>
          <AppText accessibilityRole="header" variant="heading">{copy.title}</AppText>
          <AppText variant="title" testID="how-it-works-step-title">{step.title}</AppText>
          <AppText testID="how-it-works-step-body">{step.body}</AppText>
          <View style={styles.dots}>
            {copy.steps.map((_, i) => <View key={i} style={[styles.dot, i === index && styles.dotActive]} />)}
          </View>
          <PrimaryButton testID="how-it-works-next" label={last ? copy.done : copy.next} onPress={() => (last ? close() : setIndex(index + 1))} />
          {last ? null : <PrimaryButton testID="how-it-works-skip" tone="secondary" label={copy.skip} onPress={close} />}
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(15,45,92,0.55)", justifyContent: "center", padding: spacing.lg },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md, width: "100%", maxWidth: 520, alignSelf: "center" },
  progress: { color: colors.textMuted },
  iconWrap: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center" },
  dots: { flexDirection: "row", gap: spacing.xs, alignSelf: "center" },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.border },
  dotActive: { width: 22, backgroundColor: colors.primary },
});

/** Shows the intro once, the first time the traveler reaches a city page. */
export function HowItWorksOnFirstVisit() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    let active = true;
    void hasSeenHowItWorks().then(seen => { if (active && !seen) setVisible(true); });
    return () => { active = false; };
  }, []);
  return <HowItWorksSheet visible={visible} onClose={() => { setVisible(false); void markHowItWorksSeen(); }} />;
}
