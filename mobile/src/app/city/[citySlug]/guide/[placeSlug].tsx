import { t as translate } from "@citywalk/i18n";
import { ContentRecovery } from "../../../../components/ContentRecovery";
import { uxCopy } from "../../../../design/uxCopy";
import { nativePlaceName } from "../../../../lib/displayNames";
import { CITYWALK_GUIDE_DAILY_LIMITS } from "@citywalk/traveler-core";
import { nativeRowStyle } from "../../../../design/rtlPresentation";
import { NativeBottomNavigation, NativeBrand } from "../../../../components/NativeChrome";
import { buildWalkGuideContext } from "@citywalk/traveler-core/walkGuideContext";
import { nativeAuthClient } from "../../../../lib/auth/client";
import { CityUnlockGate } from "../../../../components/CityUnlockGate";
import { revenueCatCityPassEnabled } from "../../../../lib/cityUnlock";
import { remainingWalkBudget } from "@citywalk/traveler-core/walkJourney";
import { loadActiveWalk } from "../../../../lib/walkStorage";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { NativeIcon } from "../../../../components/NativeIcon";
import { AppText, EmptyState, InlineLoadingDots, MotionView, Screen, StatusMessage } from "../../../../components/ui";
import { colors, radius, spacing, typography } from "../../../../design/tokens";
import { useGuideEligibility, usePublicPlace } from "../../../../hooks/usePublicContent";
import type { GuideAllowance, GuideSource } from "../../../../lib/api/contracts";
import { createNativeId } from "../../../../lib/visitorIdentity";
import { CitywalkApiError, type GuideQuestionInput } from "../../../../lib/api/client";
import { citywalkApi } from "../../../../lib/api/instance";
import {
  appendGuideAnswer,
  createGuideWelcome,
  startGuideTurn,
  type GuideConversationMessage,
} from "../../../../lib/guideConversation";
import { GUEST_CONVERSATION_OWNER, guideConversationStore } from "../../../../lib/guideConversationStorage";
import { canSubmitGuideQuestion, classifyGuideFailure, isGuideAllowanceExhausted, type GuideFailure } from "../../../../lib/guideFailure";
import { parsePlaceRouteIdentity } from "../../../../lib/routing";
import { guideCityHintCopy } from "../../../../lib/guideCityHintCopy";
import { triggerCitywalkHaptic } from "../../../../lib/haptics";
import { getScreenSafeAreaEdges, SCREEN_TOP_SPACING } from "../../../../lib/screenLayout";
import { useNativeLocale } from "../../../../localization/LocaleProvider";

export default function GuideScreen() {
  const params = useLocalSearchParams<{
    citySlug?: string | string[];
    placeSlug?: string | string[];
  }>();
  const identity = parsePlaceRouteIdentity(params.citySlug, params.placeSlug);
  const { locale, messages } = useNativeLocale();
  const placeState = usePublicPlace(
    identity?.citySlug ?? "invalid",
    identity?.placeSlug ?? "invalid",
    locale,
  );
  const guideState = useGuideEligibility(
    identity?.citySlug ?? "invalid",
    identity?.placeSlug ?? "invalid",
  );
  if (!identity) return <Screen navigation={false}><StatusMessage>{messages.unavailable}</StatusMessage></Screen>;
  if (placeState.status === "loading" || guideState.status === "loading") {
    return <Screen navigation={false}><AppText variant="screenTitle">{messages.askGuideTitle}</AppText><AppText accessibilityLiveRegion="polite">{uxCopy(locale).assistant}</AppText><InlineLoadingDots /></Screen>;
  }
  if (placeState.status === "error" || guideState.status === "error") {
    return <Screen navigation={false}><AppText variant="screenTitle">{messages.askGuideTitle}</AppText><ContentRecovery citySlug={identity.citySlug} retry={() => { placeState.retry(); guideState.retry(); }} /></Screen>;
  }

  const place = placeState.data.place;
  if (
    placeState.data.city.slug !== identity.citySlug ||
    place.slug !== identity.placeSlug ||
    !guideState.data.eligible
  ) {
    return (
      <Screen navigation={false}>
        <EmptyState
          description={messages.guideUnavailable}
          icon={<NativeIcon ios="sparkles" android="auto_awesome" color={colors.violet} size={28} />}
          title={messages.askGuideTitle}
        />
      </Screen>
    );
  }
  return <GuideConversationScreen
    key={`${identity.citySlug}:${identity.placeSlug}`}
    citySlug={identity.citySlug} placeSlug={identity.placeSlug}
    title={nativePlaceName(placeState.data.city.slug, place.slug, place.content.name, locale)}
    partnerFree={place.freeAccess === true}
  />;
}

type GuideConversationProps = { citySlug: string; placeSlug?: string; title: string; partnerFree?: boolean };

/** One conversation per account: signing in, out or to another account opens that traveler's own. */
export function GuideConversationScreen(props: GuideConversationProps) {
  const { locale, messages } = useNativeLocale();
  const { data: session, isPending } = nativeAuthClient.useSession();
  const owner = session?.user.id ?? GUEST_CONVERSATION_OWNER;
  // The City Pass sheet sits outside the conversation, so signing in from it keeps it open.
  return <CityUnlockGate citySlug={props.citySlug} cityName="Lübeck">{(authorize) => isPending && !session
    ? <Screen navigation={false}><AppText variant="screenTitle">{messages.askGuideTitle}</AppText><AppText accessibilityLiveRegion="polite">{uxCopy(locale).assistant}</AppText><InlineLoadingDots /></Screen>
    : <OwnedGuideConversation key={owner} owner={owner} authorize={authorize} {...props} />
  }</CityUnlockGate>;
}

function OwnedGuideConversation({ owner, authorize, citySlug, placeSlug, title, partnerFree = false }: GuideConversationProps & { owner: string; authorize(): Promise<boolean> }) {
  const router = useRouter();
  const { direction, locale, messages } = useNativeLocale();
  const welcome = placeSlug ? messages.guideWelcome : translate(locale, "assistant.cityGuideWelcome", { city: title });
  const identityCitySlug = citySlug;
  const identityPlaceSlug = placeSlug ?? "__city_context__";
  const conversationKey = `${identityCitySlug}:${identityPlaceSlug}`;
  const pendingRequest = useRef<GuideQuestionInput | undefined>(undefined);
  const [question, setQuestion] = useState("");
  const [conversation, setConversation] = useState<readonly GuideConversationMessage[]>(() => [
    createGuideWelcome(welcome),
  ]);
  const [allowance, setAllowance] = useState<GuideAllowance>();
  const [failure, setFailure] = useState<GuideFailure>();
  const [hydratedKey, setHydratedKey] = useState("");
  const hydrated = Boolean(conversationKey && hydratedKey === conversationKey);
  const [busy, setBusy] = useState(false);
  const messageSequence = useRef(0);
  const requestInFlight = useRef(false);
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    let active = true;
    if (!identityCitySlug || !identityPlaceSlug) return () => { active = false; };
    void guideConversationStore.load(owner, identityCitySlug, identityPlaceSlug).then((stored) => {
      if (!active) return;
      setAllowance(undefined);
      setFailure(undefined);
      setQuestion("");
      setConversation([createGuideWelcome(welcome), ...stored]);
      setHydratedKey(`${identityCitySlug}:${identityPlaceSlug}`);
    });
    return () => { active = false; };
  }, [owner, identityCitySlug, identityPlaceSlug, welcome]);

  useEffect(() => {
    scrollRef.current?.scrollToEnd({ animated: conversation.length > 1 });
  }, [busy, conversation]);

  useEffect(() => {
    if (!allowance) return;
    const untilReset = Math.max(0, allowance.resetAt - Date.now());
    const timer = setTimeout(() => {
      setAllowance(current => current === allowance ? undefined : current);
      setFailure(current => current === "daily_allowance" ? undefined : current);
    }, untilReset);
    return () => clearTimeout(timer);
  }, [allowance]);

  if (!hydrated) return <Screen navigation={false}><AppText variant="screenTitle">{messages.askGuideTitle}</AppText><AppText accessibilityLiveRegion="polite">{uxCopy(locale).assistant}</AppText><InlineLoadingDots /></Screen>;

  const canSend = canSubmitGuideQuestion({ busy, hydrated, allowance, failure, question });

  function nextMessageId(role: "user" | "assistant"): string {
    const existing = new Set(conversation.map(({ id }) => id));
    let id: string;
    do {
      messageSequence.current += 1;
      id = `${role}-${messageSequence.current}`;
    } while (existing.has(id));
    return id;
  }

  async function submitQuestion(nextQuestion = question) {
    const submittedQuestion = nextQuestion.trim();
    const canSubmit = canSubmitGuideQuestion({
      busy,
      hydrated,
      allowance,
      failure,
      question: submittedQuestion,
    });
    if (!canSubmit || requestInFlight.current) return;
    const turn = startGuideTurn(
      conversation,
      submittedQuestion,
      nextMessageId("user"),
    );
    if (!turn) return;

    requestInFlight.current = true;
    setConversation(turn.messages);
    setQuestion("");
    setFailure(undefined);
    setBusy(true);
    void triggerCitywalkHaptic("light");
    try {
      const active = placeSlug ? await loadActiveWalk(citySlug).catch(() => undefined) : undefined;
      const walkContext = active && active.remaining[0] === placeSlug ? buildWalkGuideContext({
        visited: active.visited.map(slug => ({ slug })), remaining: active.remaining.map(slug => ({ slug })),
        settings: active.settings, finish: active.finish,
        minutesRemaining: remainingWalkBudget(active.settings, active.startedAt),
      }) : undefined;
      const retry = pendingRequest.current;
      const date = !placeSlug ? /\b\d{4}-\d{2}-\d{2}\b/.exec(turn.question)?.[0] : undefined;
      const input: GuideQuestionInput = retry && retry.question === turn.question && retry.locale === locale
        ? retry : {
          citySlug, locale, question: turn.question, history: turn.history,
          requestId: createNativeId(),
          ...(placeSlug ? { placeSlug, walkContext } : { scope: "city" as const, ...(date ? { date } : {}) }),
        };
      pendingRequest.current = input;
      const result = await citywalkApi.askGuide(input);
      pendingRequest.current = undefined;
      setAllowance(result.allowance);
      const completed = appendGuideAnswer(turn.messages, {
        id: nextMessageId("assistant"),
        text: result.answer,
        sources: result.sources,
      });
      setConversation(completed);
      void guideConversationStore.save(owner, citySlug, identityPlaceSlug, completed);
    } catch (requestError) {
      const apiError = requestError instanceof CitywalkApiError ? requestError : undefined;
      if (apiError?.allowance) setAllowance(apiError.allowance);
      setConversation(conversation);
      setQuestion(turn.question);
      setFailure(classifyGuideFailure(requestError));
      void triggerCitywalkHaptic("error");
    } finally {
      requestInFlight.current = false;
      setBusy(false);
    }
  }

  const limitReached = isGuideAllowanceExhausted(allowance) || failure === "daily_allowance";
  // The City Pass has the same daily limit as partner content, so it is not offered there.
  const showCityPass = limitReached && allowance?.tier === "free" && revenueCatCityPassEnabled() && citySlug === "lubeck" && !partnerFree;
  const sendDisabled = !canSend;
  const hasTravelerMessage = conversation.some((message) => message.role === "user");
  const suggestions = placeSlug ? [
    messages.guideSuggestionImportant,
    messages.guideSuggestionNotice,
    messages.guideSuggestionOneMinute,
  ] : [
    translate(locale, "assistant.citySuggestionFirst", { city: title }),
    translate(locale, "assistant.citySuggestionTwoHours"),
    translate(locale, "assistant.citySuggestionRain"),
  ];

  return (
    <SafeAreaView edges={getScreenSafeAreaEdges(true)} style={[styles.safeArea, { direction }]}>
      <Stack.Screen options={{ title: messages.askGuideTitle }} />
      {placeSlug ? <NativeBrand /> : null}
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.keyboardView}
      >
        <View testID="guide-header" style={styles.guideHeader}>
          <View style={[styles.guideTitleRow, nativeRowStyle(direction)]}>
            <AppText accessibilityRole="header" style={styles.guideTitle}>Guide</AppText>
            {allowance?.tier === "free" || (!allowance && !partnerFree) ? (
              <View style={[styles.allowancePill, nativeRowStyle(direction)]}>
                <NativeIcon ios="sparkles" android="auto_awesome" color={colors.primary} size={14} />
                <AppText accessibilityLiveRegion="polite" variant="caption" style={styles.allowance}>
                  {(allowance?.remaining ?? CITYWALK_GUIDE_DAILY_LIMITS.free) === 1
                    ? messages.guideQuestionRemaining
                    : freeQuestions[locale].replace("{count}", String(allowance?.remaining ?? CITYWALK_GUIDE_DAILY_LIMITS.free))}
                </AppText>
              </View>
            ) : null}
          </View>
          <AppText style={styles.placeName}>{title}</AppText>
        </View>
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.conversation}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
        >
          {!hasTravelerMessage && !busy && !limitReached ? (
            <View style={styles.suggestionSection}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} testID="guide-suggestions" contentContainerStyle={styles.suggestionList}>
                {suggestions.map((suggestion) => (
                  <Pressable
                    accessibilityRole="button"
                    key={suggestion}
                    onPress={() => void submitQuestion(suggestion)}
                    style={({ pressed }) => [
                      styles.suggestionChip,
                      pressed && styles.suggestionChipPressed,
                    ]}
                  >
                    <AppText variant="metadata" style={styles.suggestionText}>
                      {suggestion}
                    </AppText>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          ) : null}

          <View style={styles.messages}>
            {conversation.map((message) => (
              <GuideMessageBubble
                direction={direction}
                key={message.id}
                message={message}
                sourcesLabel={messages.sources}
                cityHint={placeSlug ? undefined : guideCityHintCopy[locale]}
                sourcesCountLabel={message.sources?.length === 1
                  ? translate(locale, "assistant.sourceCountOne")
                  : messages.sourceCount.replace("{count}", String(message.sources?.length ?? 0))}
              />
            ))}
            {busy ? (
              <View
                accessibilityLabel={messages.guideThinking}
                accessibilityLiveRegion="polite"
                accessibilityRole="progressbar"
                style={[styles.bubble, styles.assistantBubble, styles.thinkingBubble]}
              >
                <InlineLoadingDots />
                <AppText variant="caption" style={styles.thinkingText}>{messages.guideThinking}</AppText>
              </View>
            ) : null}
            {limitReached ? (
              <View accessibilityLiveRegion="polite" style={styles.limitCard}>
                <AppText variant="heading" style={styles.limitTitle}>
                  {allowance?.tier === "premium" ? messages.guidePremiumLimitTitle : messages.guideFreeLimitTitle}
                </AppText>
                <AppText style={styles.limitDescription}>
                  {allowance?.tier === "premium"
                    ? messages.guidePremiumLimitBody.replace("{count}", String(allowance.limit))
                    : allowance && showCityPass
                      ? messages.guideFreeLimitBody.replace("{count}", String(allowance.limit))
                      : messages.guideRateLimited}
                </AppText>
                {showCityPass ? (
                  <Pressable
                    accessibilityRole="link"
                    onPress={() => void authorize().then((allowed) => { if (allowed) { setAllowance(undefined); setFailure(undefined); } })}
                    style={({ pressed }) => [styles.upgradeButton, pressed && styles.sendButtonPressed]}
                  >
                    <AppText variant="label" style={styles.upgradeText}>{messages.guideUnlockPass}</AppText>
                  </Pressable>
                ) : null}
                <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.maybeLaterButton}>
                  <AppText variant="caption" style={styles.limitFootnote}>{messages.guideMaybeLater}</AppText>
                </Pressable>
              </View>
            ) : failure ? (
              <View accessibilityLiveRegion="polite" style={styles.retryNotice}>
                <AppText style={styles.retryText}>
                  {failure === "abuse_limit" ? messages.guideAbuseLimited : messages.guideError}
                </AppText>
              </View>
            ) : null}
          </View>
        </ScrollView>

        <View style={styles.composer}>
          <TextInput
            accessibilityLabel={messages.questionPlaceholder}
            editable={!busy && hydrated && !limitReached}
            multiline
            maxLength={500}
            onChangeText={setQuestion}
            onSubmitEditing={() => void submitQuestion()}
            placeholder={messages.questionPlaceholder}
            placeholderTextColor={colors.textMuted}
            returnKeyType="send"
            submitBehavior="submit"
            style={[styles.input, {
              writingDirection: direction,
              textAlign: direction === "rtl" ? "right" : "left",
            }]}
            value={question}
          />
          <Pressable
            accessibilityLabel={messages.sendQuestion}
            accessibilityRole="button"
            disabled={sendDisabled}
            onPress={() => void submitQuestion()}
            style={({ pressed }) => [
              styles.sendButton,
              pressed && styles.sendButtonPressed,
              sendDisabled && styles.sendButtonDisabled,
            ]}
          >
            <NativeIcon ios="paperplane.fill" android="send" color="#FFFFFF" size={20} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
      {placeSlug ? null : <NativeBottomNavigation onScrollToTop={() => scrollRef.current?.scrollTo({ y: 0, animated: true })} />}
    </SafeAreaView>
  );
}

function GuideMessageBubble({
  direction,
  message,
  sourcesCountLabel,
  sourcesLabel,
  cityHint,
}: Readonly<{
  direction: "ltr" | "rtl";
  message: GuideConversationMessage;
  sourcesCountLabel: string;
  sourcesLabel: string;
  cityHint?: string;
}>) {
  const isUser = message.role === "user";
  const [sourcesExpanded, setSourcesExpanded] = useState(false);
  const bubble = (
    <View style={[
      styles.bubble,
      isUser ? styles.userBubble : styles.assistantBubble,
      message.kind === "error" && styles.errorBubble,
      isUser
        ? { alignSelf: direction === "rtl" ? "flex-start" : "flex-end" }
        : { alignSelf: direction === "rtl" ? "flex-end" : "flex-start" },
    ]}>
      <AppText style={isUser ? styles.userText : undefined}>{message.text}</AppText>
      {cityHint && !isUser && message.kind !== "error" && !message.sources?.length ? (
        <AppText variant="caption" testID="guide-city-hint" style={styles.cityHint}>{cityHint}</AppText>
      ) : null}
      {message.sources?.length ? (
        <View style={styles.sources}>
          <Pressable
            accessibilityLabel={sourcesCountLabel}
            accessibilityRole="button"
            accessibilityState={{ expanded: sourcesExpanded }}
            onPress={() => {
              void triggerCitywalkHaptic("light");
              setSourcesExpanded((current) => !current);
            }}
            style={({ pressed }) => [styles.sourcesToggle, pressed && styles.sourcePressed]}
          >
            <NativeIcon ios="checkmark.shield" android="verified" color={colors.teal} size={16} />
            <AppText variant="caption" style={styles.sourcesTitle}>{sourcesCountLabel}</AppText>
            <NativeIcon
              ios={sourcesExpanded ? "chevron.up" : "chevron.down"}
              android={sourcesExpanded ? "keyboard_arrow_up" : "keyboard_arrow_down"}
              color={colors.textMuted}
              size={16}
            />
          </Pressable>
          {sourcesExpanded ? (
            <MotionView style={styles.sourceList}>
              <AppText variant="caption" style={styles.sourceListTitle}>{sourcesLabel}</AppText>
              {message.sources.map((source) => (
                <GuideSourceLink key={`${message.id}-${source.placeSlug}-${source.url}`} source={source} />
              ))}
            </MotionView>
          ) : null}
        </View>
      ) : null}
    </View>
  );
  return isUser ? bubble : <MotionView>{bubble}</MotionView>;
}

function GuideSourceLink({ source }: Readonly<{ source: GuideSource }>) {
  return (
    <Pressable
      accessibilityLabel={source.label}
      accessibilityRole="link"
      onPress={() => void Linking.openURL(source.url)}
      style={({ pressed }) => [styles.source, pressed && styles.sourcePressed]}
    >
      <AppText variant="caption" style={styles.sourceText}>{source.label}</AppText>
    </Pressable>
  );
}

const freeQuestions = { de: "{count} kostenlose Fragen", en: "{count} free questions", da: "{count} gratis spørgsmål", es: "{count} preguntas gratis", nl: "{count} gratis vragen", sv: "{count} gratis frågor", ar: "{count} أسئلة مجانية" } as const;
const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  keyboardView: { flex: 1 },
  conversation: {
    width: "100%", maxWidth: 480, alignSelf: "center",
    flexGrow: 1,
    gap: spacing.lg,
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingTop: SCREEN_TOP_SPACING,
  },
  guideHeader: { gap: 4, width: "100%", maxWidth: 480, alignSelf: "center", paddingHorizontal: spacing.lg, paddingTop: SCREEN_TOP_SPACING, paddingBottom: spacing.sm, backgroundColor: colors.background },
  guideTitleRow: { alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  guideTitle: { color: "#09234D", fontFamily: Platform.OS === "ios" ? "Georgia" : "serif", fontSize: 36, lineHeight: 42, fontWeight: "700" },
  allowancePill: { alignItems: "center", gap: 6, minHeight: 36, paddingHorizontal: 12, borderRadius: 18, backgroundColor: colors.surface, boxShadow: "0px 2px 10px rgba(9,35,77,0.12)" },
  guideIdentity: { alignItems: "center", flexDirection: "row", gap: spacing.sm },
  guideIcon: {
    alignItems: "center", backgroundColor: colors.primarySoft, borderRadius: radius.pill,
    height: 40, justifyContent: "center", width: 40,
  },
  guideHeading: { flex: 1 },
  placeName: { color: colors.textMuted },
  allowance: { color: colors.primary, fontWeight: "700" },
  suggestionSection: { gap: spacing.sm },
  suggestionHeading: { color: colors.textMuted },
  suggestionList: { flexDirection: "row", gap: spacing.sm, paddingEnd: spacing.lg },
  suggestionChip: {
    backgroundColor: colors.primarySoft,
    borderRadius: radius.pill,
    justifyContent: "center",
    minHeight: 40,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  suggestionChipPressed: { backgroundColor: colors.primarySoft, opacity: 0.9 },
  suggestionText: { color: colors.primary },
  messages: { flex: 1, gap: spacing.sm, justifyContent: "flex-end" },
  bubble: {
    borderRadius: radius.lg,
    gap: spacing.sm,
    maxWidth: "88%",
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
  },
  assistantBubble: {
    backgroundColor: colors.surface,
    borderBottomStartRadius: radius.sm,
    boxShadow: "0px 2px 10px rgba(9,35,77,0.08)",
  },
  userBubble: { backgroundColor: colors.primary, borderBottomEndRadius: radius.sm },
  userText: { color: "#FFFFFF" },
  errorBubble: { backgroundColor: "#FEF2F2", borderColor: "#FECACA" },
  thinkingBubble: { alignItems: "center", flexDirection: "row" },
  thinkingText: { color: colors.textMuted },
  limitCard: { backgroundColor: colors.primarySoft, borderColor: colors.border, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, gap: spacing.sm, padding: spacing.md },
  limitTitle: { color: colors.primary },
  limitDescription: { color: colors.text },
  limitFootnote: { color: colors.textMuted },
  maybeLaterButton: { alignItems: "center", minHeight: 40, justifyContent: "center" },
  upgradeButton: { alignItems: "center", backgroundColor: colors.primary, borderRadius: radius.md, minHeight: 48, justifyContent: "center", paddingHorizontal: spacing.md },
  upgradeText: { color: "#FFFFFF" },
  retryNotice: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, padding: spacing.md },
  retryText: { color: colors.textMuted },
  sources: {
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: spacing.xs,
    paddingTop: spacing.sm,
  },
  cityHint: { color: colors.textMuted, marginTop: spacing.xs },
  sourcesToggle: { alignItems: "center", flexDirection: "row", gap: spacing.xs, minHeight: 36 },
  sourcesTitle: { color: colors.textMuted, flex: 1 },
  sourceList: { gap: spacing.xs },
  sourceListTitle: { color: colors.textSubtle },
  source: { borderRadius: radius.sm, minHeight: 36, justifyContent: "center", paddingVertical: spacing.xs },
  sourcePressed: { opacity: 0.65 },
  sourceText: { color: colors.primary, textDecorationLine: "underline" },
  composer: {
    width: "92%", maxWidth: 480, alignSelf: "center",
    alignItems: "flex-end",
    backgroundColor: colors.surface,
    borderRadius: 32,
    boxShadow: "0px 4px 16px rgba(9,35,77,0.16)",
    flexDirection: "row",
    gap: spacing.sm,
    marginBottom: spacing.xs,
    padding: spacing.sm,
  },
  input: {
    backgroundColor: "transparent",
    color: colors.text,
    flex: 1,
    maxHeight: 160,
    minHeight: 48,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    textAlignVertical: "top",
    fontSize: typography.body.fontSize,
  },
  sendButton: {
    alignItems: "center", backgroundColor: colors.primary, borderRadius: radius.pill,
    height: 48, justifyContent: "center", width: 48,
  },
  sendButtonPressed: { backgroundColor: colors.primaryPressed, transform: [{ scale: 0.96 }] },
  sendButtonDisabled: { opacity: 0.45 },
});
