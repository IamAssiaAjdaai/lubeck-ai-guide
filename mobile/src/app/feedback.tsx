import { t, type TranslationKey } from "@citywalk/i18n";
import Constants from "expo-constants";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Platform, StyleSheet, Switch, TextInput, View } from "react-native";

import { NativeIcon } from "../components/NativeIcon";
import { AppText, PrimaryButton, PressableSurface, Screen, StatusMessage } from "../components/ui";
import { colors, radius, spacing } from "../design/tokens";
import {
  FEEDBACK_AREAS,
  FEEDBACK_MESSAGE_MAX,
  sendFeedback,
  type FeedbackArea,
  type FeedbackResult,
} from "../lib/feedback";
import { useNativeLocale } from "../localization/LocaleProvider";

const AREA_KEYS: Record<FeedbackArea, TranslationKey> = {
  walk_plan: "feedback.areaWalkPlan",
  map: "feedback.areaMap",
  guide: "feedback.areaGuide",
  places: "feedback.areaPlaces",
  city_pass: "feedback.areaCityPass",
  other: "feedback.areaOther",
};

function isArea(value: unknown): value is FeedbackArea {
  return typeof value === "string" && (FEEDBACK_AREAS as readonly string[]).includes(value);
}

/**
 * App-wide feedback. Opened from Profile, or from anywhere with
 * `/feedback?area=map&screen=map` so the topic and screen are pre-filled.
 */
export default function FeedbackScreen() {
  const { locale, direction } = useNativeLocale();
  const params = useLocalSearchParams<{ area?: string; screen?: string }>();
  const label = (key: TranslationKey) => t(locale, key);
  const [area, setArea] = useState<FeedbackArea>(isArea(params.area) ? params.area : "other");
  const [rating, setRating] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [includeContext, setIncludeContext] = useState(true);
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [problem, setProblem] = useState<FeedbackResult | "empty" | null>(null);
  const screenName = typeof params.screen === "string" && /^[A-Za-z0-9._:/() -]{1,64}$/.test(params.screen)
    ? params.screen
    : "profile";

  async function submit() {
    if (!message.trim()) { setProblem("empty"); return; }
    setProblem(null);
    setState("sending");
    const result = await sendFeedback({
      area,
      rating,
      message,
      locale,
      context: includeContext
        ? {
            screen: screenName,
            appVersion: Constants.nativeAppVersion ?? Constants.expoConfig?.version ?? "unknown",
            platform: Platform.OS === "ios" || Platform.OS === "android" ? Platform.OS : "web",
          }
        : null,
    });
    if (result === "sent") { setState("sent"); return; }
    setState("idle");
    setProblem(result);
  }

  if (state === "sent") {
    return (
      <Screen navigation={false}>
        <Stack.Screen options={{ title: label("feedback.rowTitle") }} />
        <View style={styles.thanks} testID="feedback-sent">
          <View style={styles.thanksIcon}>
            <NativeIcon ios="checkmark.circle.fill" android="check_circle" color={colors.success} size={44} />
          </View>
          <AppText variant="title" style={styles.center}>{label("feedback.sentTitle")}</AppText>
          <AppText variant="metadata" style={[styles.muted, styles.center]}>{label("feedback.sentDetail")}</AppText>
          <PrimaryButton label={label("feedback.done")} onPress={() => router.back()} />
        </View>
      </Screen>
    );
  }

  const sending = state === "sending";
  const textAlign = direction === "rtl" ? "right" : "left";
  return (
    <Screen navigation={false}>
      <Stack.Screen options={{ title: label("feedback.rowTitle") }} />
      <View style={styles.header}>
        <AppText accessibilityRole="header" variant="screenTitle" style={styles.title}>{label("feedback.rowTitle")}</AppText>
        <AppText variant="metadata" style={styles.muted}>{label("feedback.rowDetail")}</AppText>
      </View>

      <View style={styles.group}>
        <AppText variant="label">{label("feedback.aboutLabel")}</AppText>
        <View style={styles.chips}>
          {FEEDBACK_AREAS.map((value) => {
            const selected = value === area;
            return (
              <PressableSurface
                key={value}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={label(AREA_KEYS[value])}
                onPress={() => setArea(value)}
                style={[styles.chip, selected && styles.chipSelected]}
              >
                <AppText variant="label" style={selected ? styles.chipTextSelected : styles.chipText}>
                  {label(AREA_KEYS[value])}
                </AppText>
              </PressableSurface>
            );
          })}
        </View>
      </View>

      <View style={styles.group}>
        <AppText variant="label">{label("feedback.ratingLabel")}</AppText>
        <View style={styles.stars}>
          {[1, 2, 3, 4, 5].map((n) => (
            <PressableSurface
              key={n}
              accessibilityRole="button"
              accessibilityLabel={label("feedback.ratingStars").replace("{n}", String(n))}
              accessibilityState={{ selected: rating === n }}
              onPress={() => setRating(rating === n ? null : n)}
              style={styles.star}
            >
              <NativeIcon
                ios={rating !== null && n <= rating ? "star.fill" : "star"}
                android={rating !== null && n <= rating ? "star" : "star_outline"}
                color={rating !== null && n <= rating ? "#C98A0B" : colors.textMuted}
                size={30}
              />
            </PressableSurface>
          ))}
        </View>
      </View>

      <View style={styles.group}>
        <AppText variant="label">{label("feedback.messageLabel")}</AppText>
        <TextInput
          accessibilityLabel={label("feedback.messageLabel")}
          placeholder={label("feedback.messagePlaceholder")}
          placeholderTextColor={colors.textMuted}
          value={message}
          onChangeText={(value) => { setMessage(value); if (problem === "empty") setProblem(null); }}
          multiline
          editable={!sending}
          maxLength={FEEDBACK_MESSAGE_MAX}
          textAlignVertical="top"
          style={[styles.input, { textAlign }]}
        />
      </View>

      <View style={styles.contextRow}>
        <AppText variant="metadata" style={styles.contextText}>{label("feedback.includeContext")}</AppText>
        <Switch
          accessibilityLabel={label("feedback.includeContext")}
          value={includeContext}
          onValueChange={setIncludeContext}
          disabled={sending}
        />
      </View>

      {problem ? (
        <StatusMessage tone="error">
          {problem === "empty" ? label("feedback.errorEmpty")
            : problem === "too-many" ? label("feedback.errorTooMany")
            : label("feedback.errorGeneric")}
        </StatusMessage>
      ) : null}

      <PrimaryButton
        label={sending ? label("feedback.sending") : label("feedback.send")}
        onPress={() => void submit()}
        disabled={sending}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.xs, paddingTop: spacing.xs },
  title: { color: "#09234D", fontFamily: Platform.OS === "ios" ? "Georgia" : "serif", fontSize: 30, lineHeight: 36, fontWeight: "700" },
  muted: { color: colors.textMuted },
  center: { textAlign: "center" },
  group: { gap: spacing.sm },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  chip: { minHeight: 44, justifyContent: "center", paddingHorizontal: spacing.md, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  chipSelected: { borderColor: colors.primary, borderWidth: 2, backgroundColor: colors.primarySoft },
  chipText: { color: colors.text },
  chipTextSelected: { color: colors.primary },
  stars: { flexDirection: "row", gap: 2 },
  star: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
  input: { minHeight: 120, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, backgroundColor: colors.surface, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, fontSize: 16, lineHeight: 22, color: colors.text },
  contextRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md, minHeight: 44 },
  contextText: { flex: 1, color: colors.textMuted },
  thanks: { alignItems: "stretch", gap: spacing.md, paddingTop: spacing.xl },
  thanksIcon: { alignItems: "center" },
});
