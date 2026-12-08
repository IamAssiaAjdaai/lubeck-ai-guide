import { t } from "@citywalk/i18n";
import type { WalkJourney } from "@citywalk/traveler-core/walkJourney";
import { useCallback, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { AppState, StyleSheet, View } from "react-native";
import { saveWalkFeedback } from "../lib/walkStorage";
import { storeReview } from "../lib/storeReview";
import { useNativeLocale } from "../localization/LocaleProvider";
import { colors, radius, spacing } from "../design/tokens";
import { AppText, Card, PressableSurface, PrimaryButton } from "./ui";

type FeedbackTag = "route" | "places" | "audio" | "hidden-gems";

function FeedbackChoices<T extends string>({ label, options, selected, multiple, onSelect }: {
  label?: string;
  options: readonly { value: T; label: string }[];
  selected: readonly T[];
  multiple?: boolean;
  onSelect: (value: T) => void;
}) {
  const { direction } = useNativeLocale();
  return (
    <View style={styles.choices}>
      {label ? <AppText variant="heading">{label}</AppText> : null}
      <View
        accessibilityRole={multiple ? undefined : "radiogroup"}
        accessibilityLabel={label}
        style={[styles.options, { direction }]}
      >
        {options.map((option) => {
          const checked = selected.includes(option.value);
          return (
            <PressableSurface
              key={option.value}
              accessibilityRole={multiple ? "checkbox" : "radio"}
              accessibilityLabel={option.label}
              accessibilityState={{ checked }}
              onPress={() => onSelect(option.value)}
              style={[styles.chip, checked && styles.chipSelected]}
            >
              <AppText variant="metadata" style={checked ? styles.labelSelected : undefined}>
                {option.label}
              </AppText>
            </PressableSurface>
          );
        })}
      </View>
    </View>
  );
}

// Mounted only on Finish. Private completion feedback is immediately available;
// the native/public store-review prompt remains an independent lifecycle below it.
export function PublicStoreReview(props: {
  journey: WalkJourney;
  onSettled?(id: string): void;
}) {
  const { journey } = props;
  const { locale } = useNativeLocale();
  const [fallback, setFallback] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedbackBusy, setFeedbackBusy] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [rating, setRating] = useState<string[]>([]);
  const [tags, setTags] = useState<FeedbackTag[]>([]);
  const lock = useRef(false);

  useFocusEffect(useCallback(() => {
    let active = true;
    void storeReview.afterCompletion(journey, () => active && AppState.currentState === "active").then(() => {
      if (active) setFallback(Boolean(storeReview.configuredUrl()));
    });
    return () => { active = false; };
  }, [journey]));

  async function persistFeedback(key: "rating" | "tags", value: string) {
    setFeedbackBusy(true);
    try {
      await saveWalkFeedback(journey.id, key, value);
      setFeedbackMessage(t(locale, "walk.thanks"));
    } catch {
      setFeedbackMessage(t(locale, "trips.tripSaveFailed"));
    } finally {
      setFeedbackBusy(false);
    }
  }

  function toggleTag(tag: FeedbackTag) {
    const next = tags.includes(tag)
      ? tags.filter((value) => value !== tag)
      : [...tags, tag];
    setTags(next);
    void persistFeedback("tags", JSON.stringify(next));
  }

  return (
    <>
      <View style={styles.feedback}>
        <FeedbackChoices
          label={t(locale, "complete.ratingQuestion")}
          options={[1, 2, 3, 4, 5].map((value) => ({
            value: String(value),
            label: `${value} ★`,
          }))}
          selected={rating}
          onSelect={(value) => {
            setRating([value]);
            void persistFeedback("rating", value);
          }}
        />
        <FeedbackChoices
          multiple
          options={[
            { value: "route" as const, label: t(locale, "planner.yourRoute") },
            { value: "places" as const, label: t(locale, "place.places") },
            { value: "audio" as const, label: t(locale, "place.audioGuide") },
            { value: "hidden-gems" as const, label: t(locale, "planner.hiddenGems") },
          ]}
          selected={tags}
          onSelect={toggleTag}
        />
        {feedbackBusy ? (
          <AppText variant="metadata" style={styles.muted}>
            {t(locale, "loading.saving")}
          </AppText>
        ) : feedbackMessage ? (
          <AppText variant="metadata" style={styles.muted}>
            {feedbackMessage}
          </AppText>
        ) : null}
      </View>

      {fallback ? (
        <Card>
          <AppText variant="heading">{t(locale, "review.title")}</AppText>
          <AppText>{t(locale, "review.description")}</AppText>
          <PrimaryButton
            wrapLabel
            label={t(locale, "review.action")}
            busy={busy}
            onPress={() => {
              if (lock.current) return;
              lock.current = true;
              setBusy(true);
              void storeReview.openFallback().finally(() => {
                setBusy(false);
                setFallback(false);
                lock.current = false;
              });
            }}
          />
        </Card>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  feedback: {
    gap: spacing.sm,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  choices: { gap: spacing.sm },
  options: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  chip: {
    minHeight: 48,
    minWidth: 48,
    maxWidth: "100%",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipSelected: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  labelSelected: { color: colors.primary },
  muted: { color: colors.textMuted },
});
