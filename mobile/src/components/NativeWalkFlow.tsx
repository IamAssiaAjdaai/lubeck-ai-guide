import { useAccountWalks } from "../hooks/useAccountWalks";
import { formatCount, formatKilometers } from "../lib/units";
import { premiumEnabled } from "../lib/revenueCatPremiumCore";
import { usePremiumAccess } from "../hooks/usePremiumAccess";
import { isPartnerFreeWalk } from "../lib/partnerAccess";
import { accountWalkState, saveAccountWalk, loadAccountWalkForOpen } from "../lib/accountWalks";
import { SaveAccountGate } from "./SaveAccountGate";
import { freeWalkUsed, markFreeWalkUsed } from "../lib/freeWalk";
import { pauseCuratedWalks, releaseNarration, stopNarrationHref } from "../lib/curatedProgressStorage";
import { PublicStoreReview } from "./PublicStoreReview";
import { t as translate, type TranslationKey } from "@citywalk/i18n";
import { nativeCategoryLabel } from "../lib/contentLabels";
import { uxCopy } from "../design/uxCopy";
import { CitywalkLoading } from "./CitywalkLoading";
import { nativeCityName, nativePlaceName } from "../lib/displayNames";
import { discoveryCopy } from "../design/discoveryCopy";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useRouter, type NativeStackNavigationProp } from "expo-router";
import {
  BackHandler,
  Linking,
  Modal,
  Platform,
  ScrollView,
  Share,
  View,
} from "react-native";
import {
  buildWalkSteps,
  type WalkBuildStage,
  deadlineForToday,
  interestTags,
  measureWalk,
  walkStopMinutes,
  type Interest,
  type Point,
  type WalkRoute,
  type WalkSettings,
} from "@citywalk/traveler-core/walkPlanner";
import {
  advanceWalk,
  proposeAddedStop,
  proposeShorterWalk,
  type WalkJourney,
} from "@citywalk/traveler-core/walkJourney";
import {
  calculateDistanceMeters,
  isEligibleTourPlace,
} from "@citywalk/traveler-core";
import { walkCopy } from "@citywalk/traveler-core/walkCopy";
import type { PublicPlaceCard } from "../lib/api/contracts";
import {
  loadCurrentWalk,
  changeCurrentWalk,
  subscribeCurrentWalk,
  observeCurrentWalk,
  commitCurrentWalkPreview,
  type CurrentWalkObservation,
  type PreviewWriteIntent,
  loadSavedWalks,
  reopenSavedWalk,
  saveWalkFeedback,
  startCurrentWalk,
  walkStartStatus,
  walkSaveStatus,
  clearCurrentWalk,
  type CurrentWalk,
} from "../lib/walkStorage";
import { loadLocalTrips } from "../lib/tripStorage";
import { createMobileTripId } from "../lib/tripNavigation";
import { loadTravelerStyle } from "../lib/travelerStyle";
import { nativeAuthClient } from "../lib/auth/client";
import { requestForegroundLocation } from "../lib/location";
import { expoForegroundLocationAdapter } from "../lib/location.expo";
import {
  completeCitywalkLiveWalk,
  disableCitywalkLiveWalk,
  enableCitywalkLiveWalk,
  getLiveWalkRuntimeStatus,
  publishForegroundLiveWalkLocation,
  refreshCitywalkLiveActivity,
} from "../lib/backgroundWalk";
import {
  loadLiveWalkSession,
  markLiveWalkRouteUpdated,
  subscribeLiveWalkSession,
  syncLiveWalkSession,
  type LiveWalkSession,
} from "../lib/liveWalkStorage";
import {
  buildLiveWalkDiagnostics,
  buildLiveWalkPresentation,
} from "../lib/liveWalkPresentation";
import { useNativeLocale } from "../localization/LocaleProvider";
import { NativeCityMap } from "./NativeCityMap";
import { NativeLiveWalkCard } from "./NativeLiveWalkCard";
import {
  AppText,
  PressableSurface,
  PrimaryButton,
  Screen,
  SectionTitle,
  StatusMessage,
} from "./ui";
import { WalkChoices, WalkPlacePicker } from "./WalkControls";
import { ReturnByTimePicker } from "./ReturnByTimePicker";
import {
  MetricSummary,
  StepProgress,
  V2Hero,
  V2Itinerary,
  V2Loading,
  V2WalkError,
} from "./V2Presentation";
import { FirstExperience } from "./FirstExperience";
import { LocationPermission } from "./LocationPermission";
import { AvailableTime } from "./AvailableTime";
import { SelectInterests } from "./SelectInterests";
import { NativeIcon } from "./NativeIcon";
import { colors } from "../design/tokens";
import { walkStyles as styles } from "../design/walkStyles";
import { captureNativeMarketingFunnelEvent } from "../lib/marketingPerformance";

import { normalizePlannerIntentScope, plannerReturnIntents } from "../lib/plannerReturnIntent";
import { plannerNavigationCopy } from "../lib/plannerNavigationCopy";
type DraftCursor = "interests" | "time" | "location" | "confirmation" | "constraints";
export type PlannerNavigationPort = { routeKey: string; navigation: NativeStackNavigationProp<Record<string, object | undefined>> };

type ActiveWalkMode = "basic" | "live";

export function NativeWalkFlow({
  citySlug,
  cityName,
  places,
  savedId,
  addSlug,
  accountSaved = false,
  contentStatus = "available",
  authorizeStart,
  authorizeNewWalk,
  interestOnboarding = false,
  cityMedia = [],
  plannerNavigation,
}: {
  plannerNavigation?: PlannerNavigationPort;
  citySlug: string;
  cityName: string;
  places: readonly PublicPlaceCard[];
  savedId?: string;
  accountSaved?: boolean;
  addSlug?: string;
  contentStatus?: "available" | "loading" | "error";
  authorizeStart?: () => Promise<boolean>;
  /** Asked before a second walk of the traveler's own; true when a City Pass allows it. */
  authorizeNewWalk?: () => Promise<boolean>;
  interestOnboarding?: boolean;
  cityMedia?: readonly import("../lib/api/contracts").PublicMedia[];
}) {
  const { locale, messages } = useNativeLocale(),
    t = walkCopy(locale),
    router = useRouter();
  const [stage, setStage] = useState<
    "hydrate" | "plan" | "building" | "preview" | "active" | "finished"
  >("hydrate");
  const account = useAccountWalks();
  const premiumAccess = usePremiumAccess();
  const canOfferPremium = premiumEnabled();
  const savedMessage = translate(locale, "saved.accountDone");
  const [saveGate, setSaveGate] = useState(false);

  const [saving, setSaving] = useState(false);
  const saveLock = useRef(false);
  const [updating, setUpdating] = useState(false);
  const [rebuildConfirmation, setRebuildConfirmation] = useState<{ current: CurrentWalk | undefined }>();
  const updateLock = useRef(false);
  const feedbackLock = useRef(false);
  const [feedbackSaving, setFeedbackSaving] = useState(false);
  const [reviewSettled, setReviewSettled] = useState<string>();
  const [showPrivateFeedback, setShowPrivateFeedback] = useState<string>();
  const reviewDidSettle = useCallback((id: string) => setReviewSettled(id), []);
  const scroll = useRef<ScrollView>(null);
  const buildLayoutReady = useRef<(() => void) | undefined>(undefined);
  const buildPresented = useRef<(() => void) | undefined>(undefined);
  const handleBuildPresented = useCallback(() => {
    buildPresented.current?.();
    buildPresented.current = undefined;
  }, []);
  const [liveSession, setLiveSession] = useState<LiveWalkSession>();
  const [foregroundPoint, setForegroundPoint] = useState<Point>();
  const [liveBusy, setLiveBusy] = useState(false);
  const [requestedActiveMode, setActiveMode] = useState<ActiveWalkMode>("basic");
  const [showManageWalk, setShowManageWalk] = useState(false);
  const [showLiveItinerary, setShowLiveItinerary] = useState(false);
  const [showLiveInspect, setShowLiveInspect] = useState(false);
  const [liveInspect, setLiveInspect] = useState("");
  const [journey, setJourney] = useState<WalkJourney>(),
    [proposed, setProposed] = useState<WalkRoute<PublicPlaceCard>>();
  // Visiting, skipping or ending moves the walk off a stop; that stop's narration stops with it.
  const narratedStop = stage === "active" ? journey?.remaining[0] : undefined;
  const leftStop = useRef(narratedStop);
  useEffect(() => {
    const previous = leftStop.current;
    leftStop.current = narratedStop;
    if (previous && previous !== narratedStop) releaseNarration(stopNarrationHref(citySlug, previous));
  }, [citySlug, narratedStop]);
  // Partner walks unlock the same controls as Premium, without an account.
  const partnerFree = isPartnerFreeWalk(journey, places);
  const premium = { active: premiumAccess.active || partnerFree };
  const activeMode: ActiveWalkMode =
    stage === "active" &&
    journey &&
    premium.active &&
    liveSession?.journeyId === journey.id
      ? "live"
      : requestedActiveMode;
  const [storageRetry, setStorageRetry] = useState(0);
  const [storageRecovery, setStorageRecovery] = useState<{ source: "hydrate" | "plan"; current?: CurrentWalk }>();
  const planObservation = useRef<CurrentWalkObservation>(undefined);
  const pendingObservation = useRef<Promise<CurrentWalkObservation>>(undefined);
  const previewIntent = useRef<PreviewWriteIntent>("new");
  const customizeExpected = useRef<WalkJourney>(undefined);
  const attemptedPreview = useRef<WalkJourney>(undefined);
  const storageEpoch = useRef(0);
  const buildTicket = useRef(0);
  const buildLock = useRef(false);
  const recoveryLock = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; storageEpoch.current += 1; buildTicket.current += 1; buildLayoutReady.current?.(); buildPresented.current?.(); };
  }, []);
  useEffect(() => {
    let alive = true;
    void loadLiveWalkSession().then((session) => {
      if (alive) setLiveSession(session);
    });
    const unsubscribe = subscribeLiveWalkSession((session) => {
      if (alive) setLiveSession(session);
    });
    return () => {
      alive = false;
      unsubscribe();
    };
  }, []);
  const [newDraft, setNewDraft] = useState(false);
  const [cursor, setCursor] = useState<DraftCursor>("interests");
  const [editingInterests, setEditingInterests] = useState(false);
  const [mountToken] = useState(() => createMobileTripId("draft"));
  const browseTicket = useRef(false);
  const [browseRequested, setBrowseRequested] = useState(0);
  const [focusReady, setFocusReady] = useState(true);
  const routeKey = plannerNavigation?.routeKey;
  const navigation = plannerNavigation?.navigation;
  const locationEntryAttempt = useRef(0);
  const [step, setStep] = useState(1),
    [minutes, setMinutes] = useState(120);
  const [returnSelection, setReturnSelection] = useState<{
    text: string;
    deadline: number | undefined;
    timeZone: string;
  }>();
  const returnBy = returnSelection?.text ?? "";
  function setReturnBy(text: string) {
    setReturnSelection(text ? {
      text,
      deadline: deadlineForToday(text),
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    } : undefined);
  }
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [stage, step]);
  const [interests, setInterests] = useState<Interest[]>([
      "history",
      "architecture",
    ]),
    [categories, setCategories] = useState<string[]>([]);
  const [walking, setWalking] = useState<WalkSettings["walking"]>("balanced");
  const [startSlug, setStartSlug] = useState(addSlug ?? places[0]?.slug ?? ""),
    [gps, setGps] = useState<Point>();
  const [startMode, setStartMode] = useState<"place" | "gps">("place"),
    [locating, setLocating] = useState(false);
  const [endMode, setEndMode] = useState<"anywhere" | "loop" | "destination">(
      "loop",
    ),
    [endSlug, setEndSlug] = useState(places[0]?.slug ?? "");
  const [panel, setPanel] = useState<"add" | "back">(),
    [message, setMessage] = useState("");
  const [now, setNow] = useState(() => Date.now()),
    [generatedAt, setGeneratedAt] = useState(() => Date.now());
  const [showMap, setShowMap] = useState(false);
  const [showActiveExtras, setShowActiveExtras] = useState(false);
  const [showMoreInterests, setShowMoreInterests] = useState(false);
  const [buildError, setBuildError] = useState<"empty" | "error">();
  const [buildStage, setBuildStage] = useState<WalkBuildStage>("matching");
  const [rating, setRating] = useState<string[]>([]),
    [fit, setFit] = useState<string[]>([]);
  const [proposalMessage, setProposalMessage] = useState("");
  const [proposalKind, setProposalKind] = useState<"adaptation" | "take_back">(
    "adaptation",
  );
  const eligible = places.filter(isEligibleTourPlace);
  const named = (slugs: string[]) =>
    slugs.flatMap((slug) => places.find((p) => p.slug === slug) ?? []);

  const samePoint = (left: Point | undefined, right: Point | undefined) =>
    Boolean(
      left &&
        right &&
        Math.abs(left.lat - right.lat) < 0.000001 &&
        Math.abs(left.lng - right.lng) < 0.000001,
    );
  const finishNameFor = (walk: WalkJourney) => {
    if (!walk.finish) return undefined;
    if (samePoint(walk.finish, walk.settings.start)) return t.tripStart;
    const place = places.find((candidate) =>
      samePoint(candidate.coordinates, walk.finish),
    );
    return place
      ? nativePlaceName(citySlug, place.slug, place.content.name, locale)
      : t.destination;
  };
  const liveStopsFor = (walk: WalkJourney) =>
    walk.remaining.flatMap((slug) => {
      const place = places.find((candidate) => candidate.slug === slug);
      if (!place) return [];
      return [{
        slug,
        name: nativePlaceName(citySlug, slug, place.content.name, locale),
        point: place.coordinates,
        // Same stop time the planner used, so the Live Activity's remaining time matches.
        durationMinutes: walkStopMinutes(place),
        storyReady: place.media.some(
          (media) =>
            media.kind === "audio" &&
            media.purpose === "audio" &&
            media.locale === locale,
        ),
      }];
    });
  async function syncLiveCompanion(
    walk: WalkJourney,
    routeUpdated = false,
  ) {
    const finishName = finishNameFor(walk);
    const session = await syncLiveWalkSession({
      journeyId: walk.id,
      citySlug,
      cityName: nativeCityName(citySlug, cityName, locale),
      locale,
      plannedMinutes: walk.settings.minutes,
      startedAt: walk.startedAt,
      ...(walk.settings.deadline === undefined
        ? {}
        : { deadline: walk.settings.deadline }),
      visitedCount: walk.visited.length,
      totalStops: walk.visited.length + walk.remaining.length,
      stops: liveStopsFor(walk),
      ...(walk.finish && finishName
        ? { finish: { name: finishName, point: walk.finish } }
        : {}),
      takeBack: walk.takeBack === true,
      ...(isPartnerFreeWalk(walk, places) ? { partnerFree: true as const } : {}),
    });
    const nextSession = routeUpdated
      ? await markLiveWalkRouteUpdated() ?? session
      : session;
    if (nextSession.enabled) {
      await refreshCitywalkLiveActivity(walk.position);
    }
    return nextSession;
  }
  const liveSyncKey = journey
    ? JSON.stringify([
        journey.id,
        journey.remaining,
        journey.visited,
        journey.finish,
        journey.takeBack === true,
        journey.settings.minutes,
        journey.settings.deadline,
        locale,
      ])
    : "";
  useEffect(() => {
    if (
      stage !== "active" ||
      !journey ||
      activeMode !== "live" ||
      !premium.active
    ) return;
    void syncLiveCompanion(journey);
    // Sync only execution identity/route changes; raw GPS publishes separately.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, activeMode, premium.active, liveSyncKey]);
  useEffect(() => {
    // The partnership ended or a stop changed: the stored session must stop
    // claiming free access. Premium is checked again on the next update.
    if (
      stage !== "active" || !journey || contentStatus !== "available" ||
      partnerFree || !liveSession?.partnerFree || liveSession.journeyId !== journey.id
    ) return;
    void syncLiveCompanion(journey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, contentStatus, partnerFree, liveSession?.partnerFree, liveSyncKey]);
  const dynamicTags = [
    ...new Set(eligible.flatMap((p) => p.tags ?? [])),
  ].filter(
    (tag) =>
      !Object.values(interestTags)
        .flat()
        .includes(tag as never),
  );
  const options = eligible.map((p) => ({
    value: p.slug,
    label: nativePlaceName(citySlug, p.slug, p.content.name, locale),
  }));
  const addOptions = options.filter(({ value }) =>
    ![...(journey?.visited ?? []), ...(journey?.remaining ?? [])].includes(value) &&
    // Without Premium, another stop would end the free access of a partner walk.
    (premiumAccess.active || places.some((place) => place.slug === value && place.freeAccess)));
  const clock = (time: number) =>
    new Intl.DateTimeFormat(locale, {
      hour: "2-digit",
      minute: "2-digit",
    }).format(time);
  const duration = (n: number) =>
    t.minutes.replace("{minutes}", formatCount(n, locale));
  const distance = (n: number) => formatKilometers(n, locale);

  useEffect(() => {
    let alive = true;
    buildLock.current = false;
    planObservation.current = undefined;
    pendingObservation.current = undefined;
    previewIntent.current = "new";
    customizeExpected.current = undefined;
    attemptedPreview.current = undefined;
    void (async () => {
      const observed = await observeCurrentWalk(citySlug);
      if (!alive) return;
      if (observed.kind === "blocked" || observed.kind === "unavailable") {
        setStorageRecovery({ source: "hydrate" });
        setStage("plan");
        return;
      }
      planObservation.current = observed;
      let restored: WalkJourney | undefined;
      let restoredPhase: "preview" | "active" = "active";
      if (savedId) {
        restored = accountSaved ? await loadAccountWalkForOpen(savedId, citySlug) : (await loadSavedWalks()).find(
          (w) => w.id === savedId && w.citySlug === citySlug,
        );
        if (!restored && !accountSaved) {
          const legacy = (await loadLocalTrips()).find(
            (w) => w.id === savedId && w.citySlug === citySlug,
          );
          const start = places.find(
            (p) => p.slug === legacy?.stopSlugs[0],
          )?.coordinates;
          if (legacy && start)
            restored = {
              id: legacy.id,
              citySlug,
              remaining: [...legacy.stopSlugs],
              visited: [],
              position: start,
              historyDistance: 0,
              startedAt: Date.now(),
              settings: {
                minutes: legacy.timeBudgetMinutes,
                interests: [...legacy.preferences.interests],
                walking:
                  legacy.preferences.walkingPreference === "less-walking"
                    ? "easy"
                    : "balanced",
                start,
              },
            };
        }
        if (!alive) return;
        if (!restored) throw new Error("walk-saved-missing");
        if (observed.kind === "current") {
          setStorageRecovery({ source: "hydrate", current: observed.current });
          setStage("plan");
          return;
        }
        restored = reopenSavedWalk(restored, createMobileTripId("walk"));
      } else {
        const current = observed.kind === "current" ? observed.current : undefined;
        restored = current?.journey;
        restoredPhase = current?.phase ?? "active";
      }
      if (!alive) return;
      if (restored) {
        const allKnown = [...restored.remaining, ...restored.visited].every(
          (slug) => places.some((p) => p.slug === slug),
        );
        const allEligible = restored.remaining.every((slug) =>
          eligible.some((p) => p.slug === slug),
        );
        if (savedId || restoredPhase === "preview" || (allKnown && allEligible)) {
          if (savedId) {
            const committed = await commitCurrentWalkPreview(restored, observed.receipt, "replay", { isCurrent: () => alive && mounted.current });
            restored = committed.journey;
          }
          if (!alive) return;
          setJourney(restored);
          setStage(savedId ? "preview" : restoredPhase);
          if (addSlug && ![...restored.visited, ...restored.remaining].includes(addSlug)) {
            const candidate = places.find((place) => place.slug === addSlug);
            const proposal = candidate
              ? proposeAddedStop(
                  restored.remaining.flatMap(
                    (slug) => places.find((place) => place.slug === slug) ?? [],
                  ),
                  candidate,
                  restored.visited,
                  restored.settings,
                  restored.position,
                  restored.finish,
                  restored.startedAt,
                )
              : undefined;
            if (proposal) setProposed(proposal);
            else {
              setPanel("add");
              setProposalMessage(t.noEligible);
            }
          }
          return;
        }
        setMessage(t.noEligible);
        setStorageRecovery({ source: "hydrate" });
        setStage("plan");
        return;
      }
      const auth = await nativeAuthClient.getSession().catch(() => ({ data: null }));
      const style = await loadTravelerStyle(auth.data?.user.id);
      if (!alive) return;
      setNewDraft(interestOnboarding && !savedId && !addSlug);
      setMinutes(style.minutes);
      setInterests([...style.interests]);
      setWalking(style.walking);
      setStage("plan");
    })().catch(() => {
      if (alive) {
        setMessage(messages.tripSaveFailed);
        setStorageRecovery({ source: "hydrate" });
        setStage("plan");
      }
    });
    return () => {
      alive = false;
      storageEpoch.current += 1;
      buildTicket.current += 1;
      buildLayoutReady.current?.();
      buildPresented.current?.();
    };
    // Hydrate once per city/saved route; locale refresh must not reset an active walk.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [citySlug, savedId, accountSaved, storageRetry]);
  useEffect(() => {
    if (stage !== "preview" && stage !== "active") return;
    return subscribeCurrentWalk(citySlug, current => {
      setMessage(previous => previous === savedMessage ? "" : previous);
      setJourney(current?.journey);
      setStage(current?.phase ?? "plan");
      // A proposal belongs to the route it was computed from.
      setProposed(undefined);
      setProposalMessage("");
    });
  }, [citySlug, stage, savedMessage]);
  useEffect(() => {
    if (stage !== "active") return;
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, [stage]);
  const draftBack = useCallback(() => {
    locationEntryAttempt.current += 1;
    if (editingInterests) { setEditingInterests(false); setCursor("constraints"); return true; }
    const previous: Partial<Record<DraftCursor, DraftCursor>> = { constraints: "confirmation", confirmation: "location", location: "time", time: "interests" };
    if (!previous[cursor]) return false;
    setMessage(""); setCursor(previous[cursor]!); return true;
  }, [cursor, editingInterests, setMessage]);
  // A native swipe must not remove the controller while Back means an internal step.
  useEffect(() => {
    if (!navigation) return;
    navigation.setOptions({ gestureEnabled: !(newDraft && stage === "plan" && (cursor !== "interests" || editingInterests)) });
  }, [navigation, newDraft, stage, cursor, editingInterests]);
  useEffect(() => {
    if (!navigation || !newDraft || stage !== "plan") return;
    let alive = true;
    let check = 0;
    const onFocus = async () => {
      const ticket = ++check;
      if (routeKey) plannerReturnIntents.revoke(routeKey, mountToken);
      setFocusReady(false);
      const observed = await observeCurrentWalk(citySlug);
      if (!alive || ticket !== check) return;
      // This read diagnoses conflicts; it never refreshes the original write receipt.
      if (observed.kind === "blocked" || observed.kind === "unavailable" || observed.kind === "current") {
        setStorageRecovery({ source: "plan", current: observed.kind === "current" ? observed.current : undefined });
      }
      setFocusReady(true);
    };
    const unsubscribe = navigation.addListener("focus", () => { void onFocus(); });
    const blur = navigation.addListener("blur", () => { check += 1; setFocusReady(false); });
    if (navigation.isFocused()) void onFocus();
    return () => { alive = false; unsubscribe(); blur(); };
  }, [navigation, newDraft, stage, citySlug, routeKey, mountToken]);
  const leaseReady = newDraft && stage === "plan" && cursor === "constraints" && !editingInterests &&
    !storageRecovery && !buildError && contentStatus === "available";
  useEffect(() => {
    if (!routeKey) return;
    if (!leaseReady) plannerReturnIntents.revoke(routeKey, mountToken);
    return () => { plannerReturnIntents.revoke(routeKey, mountToken); };
  }, [routeKey, mountToken, leaseReady]);
  useEffect(() => {
    if (!routeKey || !leaseReady || !browseRequested || !browseTicket.current || !focusReady || (navigation && !navigation.isFocused())) return;
    // Publish only for this browse ticket, after healthy constraints commit.
    const envelope = plannerReturnIntents.publish({ citySlug, routeKey, mountToken,
      normalizedIntentScope: normalizePlannerIntentScope({ citySlug })!, ready: "constraints" });
    if (!envelope) { browseTicket.current = false; queueMicrotask(() => { if (mounted.current) setMessage(t.invalid); }); return; }
    browseTicket.current = false;
    router.push({ pathname: "/city/[citySlug]", params: envelope });
  }, [routeKey, mountToken, leaseReady, citySlug, browseRequested, focusReady, navigation, router, t.invalid]);
  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        if (navigation && !navigation.isFocused()) return false;
        if (rebuildConfirmation) {
          if (!updateLock.current) setRebuildConfirmation(undefined);
          return true;
        }
        if (proposed) {
          setProposed(undefined);
          return true;
        }
        if (panel) {
          setPanel(undefined);
          return true;
        }
        if (newDraft && stage === "plan" && !buildError && !storageRecovery) return draftBack();
        if (stage === "plan" && step > 1) {
          locationEntryAttempt.current += 1;
          setStep((value) => value - 1);
          return true;
        }
        return false;
      },
    );
    return () => subscription.remove();
  }, [navigation, newDraft, draftBack, storageRecovery, proposed, panel, stage, step, rebuildConfirmation, interestOnboarding, buildError, journey, savedId, addSlug]);
  async function locate(applyResult: () => boolean = () => true) {
    setLocating(true);
    const result = await requestForegroundLocation(
      expoForegroundLocationAdapter,
    );
    setLocating(false);
    if (!applyResult()) return false;
    if (result.status === "available") {
      setGps({ lat: result.location.latitude, lng: result.location.longitude });
      setStartMode("gps");
      setMessage("");
    } else setMessage(t.gpsHelp);
    return result.status === "available";
  }
  async function build() {
    if (buildLock.current || recoveryLock.current || storageRecovery || (newDraft && (!focusReady || contentStatus !== "available" || (navigation && !navigation.isFocused())))) return;
    buildLock.current = true;
    const ticket = ++buildTicket.current;
    const epoch = storageEpoch.current;
    const isCurrent = () => mounted.current && epoch === storageEpoch.current && ticket === buildTicket.current;
    try {
      const start =
        startMode === "gps"
          ? gps
          : places.find((p) => p.slug === startSlug)?.coordinates;
      const finish =
        endMode === "loop"
          ? start
          : endMode === "destination"
            ? places.find((p) => p.slug === endSlug)?.coordinates
            : undefined;
      const deadline = returnSelection?.deadline;
      const hasUsableDeadline = () => !returnSelection || (
        deadline !== undefined && deadline > Date.now() &&
        returnSelection.timeZone === Intl.DateTimeFormat().resolvedOptions().timeZone
      );
      // Name the field that needs attention (#500).
      const problem = !start ? t.invalidStart
        : !hasUsableDeadline() ? t.invalidReturnTime
          : endMode === "destination" && !finish ? t.invalidDestination
            : undefined;
      if (!start || problem) {
        setMessage(problem ?? t.invalidStart);
        return;
      }
      const settings: WalkSettings = {
        minutes, deadline, start: { ...start }, finish: finish ? { ...finish } : undefined,
        interests: [...interests], categories: [...categories], walking,
        ...(typeof previewIntent.current === "object" && customizeExpected.current?.settings.selectedPlaceSlugs
          ? { selectedPlaceSlugs: [...customizeExpected.current.settings.selectedPlaceSlugs] } : {}),
      };
      const intent = previewIntent.current;
      const observed = pendingObservation.current ? await pendingObservation.current : planObservation.current;
      if (!isCurrent()) return;
      if (!observed || observed.kind === "blocked" || observed.kind === "unavailable") {
        setStorageRecovery({ source: "plan" });
        return;
      }
      if (typeof intent === "object" && (observed.kind !== "current" ||
          JSON.stringify(observed.current.journey) !== JSON.stringify(customizeExpected.current))) {
        setStorageRecovery({ source: "plan", current: observed.kind === "current" ? observed.current : undefined });
        return;
      }
      // Changing the walk in hand stays free; only another new one needs the pass.
      if (intent === "new" && !await allowNewWalk()) return;
      if (!isCurrent()) return;
      setMessage("");
      setBuildStage("matching");
      const presented = new Promise<void>((resolve) => { buildPresented.current = resolve; });
      setStage("building");
      // Wait for this native view's real layout, not a synthetic display timer.
      // A fast local plan must not finish before its progress screen is attached.
      await new Promise<void>((resolve) => { buildLayoutReady.current = resolve; });
      if (!isCurrent()) return;
      const steps = buildWalkSteps(places, settings);
      let result = steps.next();
      while (!result.done) {
        setBuildStage(result.value);
        // Render before the next synchronous work unit; no decorative delay.
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
        if (!isCurrent()) return;
        result = steps.next();
      }
      // Local planning can finish during the native entrance transition. Keep
      // its real progress mounted until that transition has actually completed.
      await presented;
      if (!isCurrent()) return;
      if (!hasUsableDeadline()) {
        setMessage(t.invalidReturnTime);
        setStage("plan");
        return;
      }
      const route = result.value;
      if (!route.places.length) {
        setBuildError("empty");
        setStage("plan");
        return;
      }
      // eslint-disable-next-line react-hooks/purity -- Existing async event handler, never invoked during render.
      const time = Date.now();
      setGeneratedAt(time);
      setNow(time);
      const remaining = route.places.map(place => place.slug);
      const previousAttempt = attemptedPreview.current;
      const sameAttempt = previousAttempt?.citySlug === citySlug &&
        JSON.stringify(previousAttempt.settings) === JSON.stringify(settings) &&
        JSON.stringify(previousAttempt.remaining) === JSON.stringify(remaining);
      const generated: WalkJourney = {
        id: sameAttempt ? previousAttempt.id : createMobileTripId("walk"),
        citySlug,
        settings,
        remaining,
        visited: [],
        position: start,
        finish,
        historyDistance: 0,
        startedAt: time,
      };
      attemptedPreview.current = generated;
      const committed = await commitCurrentWalkPreview(generated, observed.receipt, intent, { isCurrent });
      if (!isCurrent()) return;
      attemptedPreview.current = undefined;
      if (intent === "new" && authorizeNewWalk) await markFreeWalkUsed(citySlug);
      if (!isCurrent()) return;
      setJourney(committed.journey);
      setStage("preview");
    } catch (error) {
      if (!isCurrent()) return;
      const code = error instanceof Error ? error.message : "";
      if (code === "walk-changed" || code.startsWith("walk-storage-")) setStorageRecovery({ source: "plan" });
      else setBuildError("error");
      setStage("plan");
    } finally {
      if (ticket === buildTicket.current) buildLock.current = false;
    }
  }
  async function update(
    next: WalkJourney,
    phase: "preview" | "active" = stage === "preview" ? "preview" : "active",
    liveRouteUpdated = false,
  ) {
    if (updateLock.current) return false;
    updateLock.current = true; setUpdating(true);
    try {
      const result = await changeCurrentWalk(citySlug, current => {
        if (!current || current.journey.id !== next.id) throw new Error("Walk changed");
        const changesStops = next.remaining !== journey?.remaining || next.visited !== journey?.visited;
        if (changesStops && JSON.stringify([current.journey.remaining, current.journey.visited]) !== JSON.stringify([journey?.remaining, journey?.visited])) throw new Error("Walk changed");
        return { phase, journey: changesStops ? next : { ...next, remaining: current.journey.remaining, visited: current.journey.visited } };
      });
      setJourney(result.journey);
      setNow(Date.now());
      if (phase === "active" && activeMode === "live" && premium.active) {
        await syncLiveCompanion(result.journey, liveRouteUpdated);
      }
      return true;
    } catch { setMessage(messages.tripSaveFailed); return false; }
    finally { updateLock.current = false; setUpdating(false); }
  }
  async function save() {
    if (!journey || saveLock.current || account.loading) return;
    if (!account.userId) { setSaveGate(true); return; }
    saveLock.current = true; setSaving(true); setMessage("");
    try {
      const linked = await saveAccountWalk(journey, places, contentStatus === "available", account.userId);
      // Another screen may have edited membership while storage was settling.
      setJourney(current => current?.id === linked.id
        ? { ...current, accountSavedWalkId: linked.accountSavedWalkId, accountSavedUserId: linked.accountSavedUserId } : current);
      setMessage(translate(locale, "saved.accountDone"));
    } catch (error) {
      const code = error instanceof Error ? error.message : "";
      setMessage(code === "walk-save-empty" ? t.saveEmpty
        : code === "walk-save-loading" || code === "walk-save-unresolved" ? t.saveContentUnavailable : messages.tripSaveFailed);
    }
    finally { saveLock.current = false; setSaving(false); }
  }
  async function start(mode: ActiveWalkMode = "basic") {
    if (!journey || updateLock.current) return;
    if (mode === "live" && !premium.active) {
      unlockPremium();
      return;
    }
    updateLock.current = true; setUpdating(true);
    try {
      if (walkStartStatus(journey, places, contentStatus === "available") !== "ready") return;
      if (!partnerFree && authorizeStart && !await authorizeStart()) return;
      const next = await startCurrentWalk(citySlug, journey.id, places, contentStatus === "available");
      // The tour that was running gives way; failing to pause it must not block this walk.
      await pauseCuratedWalks().catch(() => undefined);
      setActiveMode(mode);
      setJourney(next.journey);
      // Only reached from the explicit Start button after storage authorization.
      // eslint-disable-next-line react-hooks/purity -- Existing async event handler, never invoked during render.
      setNow(Date.now());
      setStage("active");
      void captureNativeMarketingFunnelEvent("walk_started", citySlug);
      if (mode === "live") {
        try {
          const session = await syncLiveCompanion(next.journey);
          setLiveSession(session);
          const result = await enableCitywalkLiveWalk();
          setLiveSession(await loadLiveWalkSession());
          if (result === "enabled") {
            await refreshCitywalkLiveActivity(next.journey.position);
            setMessage(translate(locale, "liveWalk.enabled"));
          } else if (result === "denied") {
            setMessage(translate(locale, "liveWalk.locationNeeded"));
          } else {
            setMessage(translate(locale, "liveWalk.unavailable"));
          }
        } catch {
          setMessage(translate(locale, "liveWalk.unavailable"));
        }
      } else {
        setForegroundPoint(undefined);
      }
    } catch (error) {
      const code = error instanceof Error ? error.message : "";
      setMessage(code === "walk-start-empty" ? t.emptyHelp
        : code === "walk-start-unresolved" || code === "walk-start-loading" ? t.planContentUnavailable : messages.tripSaveFailed);
    } finally { updateLock.current = false; setUpdating(false); }
  }
  async function allowNewWalk() {
    if (!authorizeNewWalk || !await freeWalkUsed(citySlug) || await authorizeNewWalk()) return true;
    setMessage(translate(locale, "cityPass.freeWalkUsed"));
    return false;
  }
  async function requestRebuild() {
    if (updateLock.current) return;
    // Ask before the current walk is cleared, so a traveler without a pass keeps it.
    if (!await allowNewWalk()) return;
    try {
      const current = await loadCurrentWalk(citySlug);
      if (journey && current?.journey.id !== journey.id) throw new Error("walk-changed");
      setMessage(""); setRebuildConfirmation({ current });
    }
    catch { setMessage(messages.tripSaveFailed); }
  }
  async function rebuild() {
    if (!rebuildConfirmation || updateLock.current) return;
    updateLock.current = true; setUpdating(true);
    try {
      await clearCurrentWalk(citySlug, rebuildConfirmation.current);
      await completeCitywalkLiveWalk();
      planObservation.current = await observeCurrentWalk(citySlug);
      pendingObservation.current = undefined;
      previewIntent.current = "new";
      customizeExpected.current = undefined;
      attemptedPreview.current = undefined;
      setJourney(undefined); setProposed(undefined); setPanel(undefined);
      setLiveSession(undefined); setForegroundPoint(undefined); setActiveMode("basic");
      setShowManageWalk(false); setShowLiveItinerary(false); setShowLiveInspect(false);
      setProposalMessage(""); setMessage(""); setBuildError(undefined);
      setNewDraft(interestOnboarding && !savedId && !addSlug);
      setCursor("interests"); setEditingInterests(false);
      setStep(1); setMinutes(120); setReturnBy("");
      setInterests(["history", "architecture"]); setCategories([]); setWalking("balanced");
      setStartSlug(places[0]?.slug ?? ""); setEndSlug(places[0]?.slug ?? "");
      setGps(undefined); setStartMode("place"); setEndMode("loop");
      setShowMap(false); setBuildStage("matching");
      setNow(Date.now()); setGeneratedAt(Date.now()); setRating([]); setFit([]);
      setReviewSettled(undefined); setShowPrivateFeedback(undefined);
      setRebuildConfirmation(undefined); setStage("plan");
    } catch { setMessage(messages.tripSaveFailed); }
    finally { updateLock.current = false; setUpdating(false); }
  }
  function unlockPremium() {
    if (canOfferPremium) router.push("/premium");
  }
  function shorten() {
    if (!premium.active) {
      unlockPremium();
      return;
    }
    if (!journey) return;
    try {
      setProposalKind("adaptation");
      setProposed(
        proposeShorterWalk(
          named(journey.remaining),
          journey.settings,
          journey.position,
          journey.finish,
        ),
      );
      setProposalMessage("");
    } catch {
      setMessage(t.noEligible);
    }
  }
  function add(slug: string) {
    if (!premium.active) {
      unlockPremium();
      return;
    }
    if (!journey) return;
    const place = places.find((p) => p.slug === slug);
    if (!place) return;
    const next = proposeAddedStop(
      named(journey.remaining),
      place,
      journey.visited,
      journey.settings,
      journey.position,
      journey.finish,
      journey.startedAt,
    );
    if (next) {
      setProposalKind("adaptation");
      setProposed(next);
      setPanel(undefined);
      setProposalMessage("");
    } else setProposalMessage(t.noEligible);
  }
  function back(point: Point) {
    if (!premium.active) {
      unlockPremium();
      return;
    }
    if (journey) {
      setProposalKind("take_back");
      setProposed(measureWalk([], journey.position, point));
      setPanel(undefined);
    }
  }
  async function navigate(point: Point) {
    try {
      await Linking.openURL(
        `https://www.google.com/maps/dir/?api=1&destination=${point.lat},${point.lng}&travelmode=walking`,
      );
    } catch {
      setMessage(messages.unavailable);
    }
  }
  async function toggleLiveWalk() {
    if (!journey || liveBusy) return;
    if (!premium.active) {
      unlockPremium();
      return;
    }
    setLiveBusy(true);
    setMessage("");
    try {
      if (liveSession?.enabled && liveSession.journeyId === journey.id) {
        await disableCitywalkLiveWalk();
        setLiveSession(await loadLiveWalkSession());
        return;
      }
      setActiveMode("live");
      await syncLiveCompanion(journey);
      const result = await enableCitywalkLiveWalk();
      setLiveSession(await loadLiveWalkSession());
      if (result === "enabled") {
        await refreshCitywalkLiveActivity(journey.position);
        setMessage(translate(locale, "liveWalk.enabled"));
      } else if (result === "denied") {
        setMessage(translate(locale, "liveWalk.locationNeeded"));
      } else {
        setMessage(translate(locale, "liveWalk.unavailable"));
      }
    } finally {
      setLiveBusy(false);
    }
  }

  async function inspectLiveWalk() {
    if (!journey) return;
    const session = await loadLiveWalkSession();
    const runtime = await getLiveWalkRuntimeStatus();
    const diagnostics = session
      ? buildLiveWalkDiagnostics(
          session,
          session.lastPublished?.point ?? journey.position,
        )
      : undefined;
    setLiveInspect(JSON.stringify({ ...runtime, diagnostics }, null, 2));
    setShowLiveInspect(true);
  }
  async function feedback(key: "rating" | "fit", value: string) {
    if (!journey || feedbackLock.current) return;
    feedbackLock.current = true; setFeedbackSaving(true);
    try {
      await saveWalkFeedback(journey.id, key, value);
      (key === "rating" ? setRating : setFit)([value]);
      setMessage(t.thanks);
    } catch {
      setMessage(messages.tripSaveFailed);
    } finally { feedbackLock.current = false; setFeedbackSaving(false); }
  }
  const route = journey
    ? measureWalk(named(journey.remaining), journey.position, journey.finish)
    : undefined;
  const startStatus = contentStatus === "error" ? "unresolved"
    : journey ? walkStartStatus(journey, places, contentStatus === "available") : "empty";
  const saveStatus = contentStatus === "error" ? "unresolved"
    : journey ? walkSaveStatus(journey, places, contentStatus === "available") : "empty";
  const savedState = journey && account.userId ? accountWalkState(journey, account.walks, account.userId).status : "unsaved";
  const saveLabel = translate(locale, savedState === "saved" ? "saved.walkSaved" : savedState === "changed" ? "saved.updateWalk" : "saved.saveWalk");
  const saveFeedback = saveStatus !== "ready" ? <StatusMessage>{saveStatus === "empty" ? t.saveEmpty
    : saveStatus === "loading" ? discoveryCopy(locale).loadingWalkContent : t.saveContentUnavailable}</StatusMessage> : null;
  // Do not silently promote a different place if refreshed content loses a stop.
  const current = places.find((place) => place.slug === journey?.remaining[0]);
  const eta =
    (stage === "preview" ? generatedAt : now) + (route?.minutes ?? 0) * 60000;
  const deadline = journey?.settings.deadline;
  const isLiveActive = stage === "active" && activeMode === "live" && premium.active;
  const livePresentation =
    activeMode === "live" &&
    premium.active &&
    journey &&
    liveSession?.journeyId === journey.id
      ? buildLiveWalkPresentation(
          liveSession,
          foregroundPoint ?? liveSession.lastPublished?.point ?? journey.position,
          now,
        )
      : undefined;
  const liveNavigationTarget = journey?.takeBack
    ? journey.finish
    : current?.coordinates ?? journey?.finish;
  const itinerary = (
    items: PublicPlaceCard[],
    interactive = true,
    removeInOverflow = false,
    compact = false,
  ) => (
    <View style={styles.section}>
      <SectionTitle>{t.itinerary}</SectionTitle>
      <V2Itinerary
        places={items}
        citySlug={citySlug}
        interactive={interactive}
        removeInOverflow={removeInOverflow}
        compact={compact}
      />
    </View>
  );
  const summary = (r: WalkRoute<PublicPlaceCard>) => (
    <View style={styles.previewSummary}>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {([
          { value: duration(r.minutes), label: ({ en: "Duration", de: "Dauer", da: "Varighed", sv: "Tid", nl: "Duur", es: "Duración", ar: "المدة" } as Record<string, string>)[locale] ?? "Duration" },
          { value: distance(r.distance), label: ({ en: "Distance", de: "Strecke", da: "Afstand", sv: "Sträcka", nl: "Afstand", es: "Distancia", ar: "المسافة" } as Record<string, string>)[locale] ?? "Distance" },
          { value: String(r.places.length), label: t.stops },
        ] as const).map((metric) => (
          <View key={metric.label} style={{ flex: 1, minWidth: 0, alignItems: "center", justifyContent: "center", gap: 4, borderRadius: 12, paddingVertical: 13, paddingHorizontal: 4, backgroundColor: colors.surfaceMuted }}>
            <AppText variant="label" style={{ color: colors.text }} numberOfLines={1}>{metric.value}</AppText>
            <AppText variant="caption" style={{ color: colors.textMuted }} numberOfLines={1}>{metric.label}</AppText>
          </View>
        ))}
      </View>
      <AppText variant="caption" style={styles.muted}>
        {translate(locale, "walk.estimateShort")}
        {r.finish ? ` · ${t.returnLeg}` : ""}
      </AppText>
    </View>
  );
  const customize = () => {
    if (!journey) return;
    setNewDraft(false);
    previewIntent.current = { customize: journey.id };
    attemptedPreview.current = undefined;
    customizeExpected.current = journey;
    pendingObservation.current = observeCurrentWalk(citySlug);
    setStage("plan");
    setStep(1);
    setShowMap(false);
    const settings = journey.settings;
    setMinutes(settings.minutes);
    setInterests(settings.interests);
    setCategories(settings.categories ?? []);
    setWalking(settings.walking);
    setGps(settings.start);
    setStartMode("gps");
    const deadline = settings.deadline;
    const localDeadline = deadline === undefined ? undefined : new Date(deadline);
    setReturnSelection(localDeadline ? {
      text: `${String(localDeadline.getHours()).padStart(2, "0")}:${String(localDeadline.getMinutes()).padStart(2, "0")}`,
      deadline,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    } : undefined);
    const endpoint = places.find(
      (p) =>
        p.coordinates.lat === settings.finish?.lat &&
        p.coordinates.lng === settings.finish?.lng,
    );
    setEndMode(
      !settings.finish ? "anywhere" : endpoint ? "destination" : "loop",
    );
    if (endpoint) setEndSlug(endpoint.slug);
  };

  async function retryStorage() {
    if (recoveryLock.current || buildLock.current) return;
    if (storageRecovery?.source === "hydrate") {
      setStorageRecovery(undefined);
      setStage("hydrate");
      setStorageRetry(value => value + 1);
      return;
    }
    recoveryLock.current = true;
    const epoch = storageEpoch.current;
    try {
      const observed = await observeCurrentWalk(citySlug);
      if (!mounted.current || storageEpoch.current !== epoch) return;
      if (observed.kind === "blocked" || observed.kind === "unavailable") {
        setStorageRecovery({ source: "plan" });
        return;
      }
      if (observed.kind === "current") {
        const candidate = attemptedPreview.current;
        // An uncertain write can have reached disk. Reconcile that exact preview
        // on explicit Retry; never generate another session over it or auto-start.
        const sameCandidate = candidate && observed.current.phase === "preview" &&
          Object.entries(candidate).every(([key, value]) => JSON.stringify((observed.current.journey as unknown as Record<string, unknown>)[key]) === JSON.stringify(value));
        if (sameCandidate) {
          attemptedPreview.current = undefined;
          setJourney(observed.current.journey);
          setStage("preview");
          setBuildError(undefined);
          setStorageRecovery(undefined);
          return;
        }
        if (typeof previewIntent.current !== "object" ||
            JSON.stringify(observed.current.journey) !== JSON.stringify(customizeExpected.current)) {
          setStorageRecovery({ source: "plan", current: observed.current });
          return;
        }
      } else if (typeof previewIntent.current === "object") {
        setStorageRecovery({ source: "plan" });
        return;
      }
      planObservation.current = observed;
      pendingObservation.current = undefined;
      setStorageRecovery(undefined);
      setBuildError(undefined);
      // Retry keeps the new draft at its cursor; legacy planner retains step-one recovery.
      setStep(newDraft ? 3 : 1);
    } finally { recoveryLock.current = false; }
  }

  const preferenceControls = <>
              {dynamicTags.length ? (
                <>
                  <PressableSurface
                    accessibilityRole="button"
                    accessibilityLabel={translate(locale, showMoreInterests ? "planner.showLess" : "planner.showMore")}
                    style={styles.tertiaryAction}
                    onPress={() => setShowMoreInterests((value) => !value)}
                  >
                    <AppText variant="label" style={styles.tertiaryText}>
                      {translate(locale, "planner.moreInterests")} · {translate(locale, showMoreInterests ? "planner.showLess" : "planner.showMore")}
                    </AppText>
                  </PressableSurface>
                  {showMoreInterests || categories.length ? (
                    <WalkChoices
                      label=""
                      multiple
                      interestGrid
                      compactInterests
                      options={dynamicTags.map((value) => ({
                        value,
                        label: nativeCategoryLabel(value, locale),
                      }))}
                      selected={categories}
                      onSelect={(key) =>
                        setCategories((v) =>
                          v.includes(key)
                            ? v.filter((k) => k !== key)
                            : [...v, key],
                        )
                      }
                    />
                  ) : null}
                </>
              ) : null}
              <WalkChoices
                label={t.walking}
                variant="segment"
                compact
                compactPace
                options={(["easy", "balanced", "long"] as const).map(
                  (value) => ({
                    value,
                    label: translate(locale, `profile.walking_${value}` as TranslationKey),
                  }),
                )}
                selected={[walking]}
                onSelect={setWalking}
              />
  </>;
  if (storageRecovery) {
    return <Screen navigation={false}>
      <StatusMessage>{messages.tripSaveFailed}</StatusMessage>
      <V2WalkError retry={() => void retryStorage()} close={() => router.replace({ pathname: "/city/[citySlug]", params: { citySlug } })} />
      {storageRecovery.current ? <PrimaryButton label={translate(locale, "trips.resumeTrip")} onPress={() => router.replace({ pathname: "/city/[citySlug]/walk", params: { citySlug } })} /> : null}
    </Screen>;
  }

  if (newDraft && stage === "plan" && !buildError && cursor === "interests") {
    const done = () => { setCursor(editingInterests ? "constraints" : "time"); setEditingInterests(false); };
    return <SelectInterests citySlug={citySlug} cityName={cityName} selected={interests}
      onToggle={key => setInterests(values => values.includes(key) ? values.filter(value => value !== key) : [...values, key])}
      onContinue={() => { if (interests.length) done(); }}
      onSkip={() => { setInterests([]); done(); }}
      onBack={() => { if (!draftBack()) { if (router.canGoBack()) router.back(); else router.replace({ pathname: "/city/[citySlug]", params: { citySlug } }); } }} />;
  }
  if (interestOnboarding && stage === "plan" && !buildError && (newDraft ? cursor === "time" : step === 1)) {
    return <AvailableTime citySlug={citySlug} cityName={cityName} minutes={minutes} onSelect={setMinutes}
      onContinue={() => { if (newDraft) setCursor("location"); else setStep(2); }}
      onBack={() => { if (newDraft) draftBack(); else if (router.canGoBack()) router.back(); else router.replace({ pathname: "/city/[citySlug]", params: { citySlug } }); }}>
      <AppText variant="label">{t.deadlineQuestion}</AppText>
      <AppText variant="metadata" style={styles.muted}>{t.deadlineHelp}</AppText>
      <ReturnByTimePicker label={t.returnBy} value={returnBy} onChangeText={setReturnBy} placeholder={translate(locale, "planner.timePlaceholder")} suggestedMinutes={minutes} />
    </AvailableTime>;
  }
  if (newDraft && stage === "plan" && !buildError && cursor === "location") {
    return <LocationPermission busy={locating} error={message || undefined}
      onUseLocation={() => {
        if (locating) return;
        const attempt = ++locationEntryAttempt.current;
        void locate(() => mounted.current && attempt === locationEntryAttempt.current).then(available => { if (available && attempt === locationEntryAttempt.current) setCursor("confirmation"); });
      }}
      onSkip={() => { locationEntryAttempt.current += 1; setMessage(""); setCursor("confirmation"); }}
      onBack={draftBack} />;
  }
  if (newDraft && stage === "plan" && !buildError && cursor === "confirmation") {
    const constraints = () => { setCursor("constraints"); setStep(3); };
    return <FirstExperience citySlug={citySlug} cityName={cityName} cityMedia={cityMedia}
      onBack={draftBack} onContinue={constraints}
      onExplore={() => {
        if (!routeKey || browseTicket.current) return;
        browseTicket.current = true; setBrowseRequested(value => value + 1); constraints();
      }} />;
  }
  return (
    <Screen
      scrollViewRef={scroll}
      onBack={
        stage === "plan" && newDraft ? draftBack : stage === "plan" && step > 1
          ? () => setStep((value) => value - 1)
          : undefined
      }
      navigation={false}
      footer={
        stage === "plan" && !buildError ? (
          <PrimaryButton
            wrapLabel
            label={newDraft ? t.buildAction : step < 3 ? t.continue : t.buildAction}
            disabled={(step === 3 && !eligible.length) || (newDraft && (!focusReady || contentStatus !== "available"))}
            leadingIcon={
              <NativeIcon
                ios="location.fill"
                android="near_me"
                color={colors.surface}
              />
            }
            onPress={() =>
              !newDraft && step < 3 ? setStep((value) => value + 1) : void build()
            }
          />
        ) : undefined
      }
    >
      {message ? <StatusMessage>{message}</StatusMessage> : null}
      {stage === "hydrate" ? <CitywalkLoading compact label={discoveryCopy(locale).restoringWalk} /> : null}
      {stage === "building" ? <V2Loading stage={buildStage} onPresented={handleBuildPresented} onReady={() => {
        scroll.current?.scrollTo({ y: 0, animated: false });
        buildLayoutReady.current?.();
        buildLayoutReady.current = undefined;
      }} /> : null}
      {buildError ? (
        <V2WalkError
          empty={buildError === "empty"}
          recoveryLabel={buildError === "empty" ? t.rebuild : undefined}
          retry={() => {
            if (buildError === "empty") { void requestRebuild(); return; }
            void retryStorage();
          }}
          close={() =>
            router.replace({
              pathname: "/city/[citySlug]",
              params: { citySlug },
            })
          }
        />
      ) : null}
      {stage === "plan" && !buildError ? (
        <>
          <StepProgress
            step={step}
            label={t.step.replace("{step}", String(step))}
          />
          <V2Hero
            compact
            title={t.build}
            subtitle={
              step === 1
                ? t.timeQuestion
                : step === 2
                  ? translate(locale, "planner.stepTwoTitle")
                  : translate(locale, "planner.stepThreeTitle")
            }
          />
          {step === 1 ? (
            <>
              <WalkChoices
                label=""
                variant="time"
                options={[
                  { value: 60, label: t.hour1, description: t.quickWalk },
                  { value: 120, label: t.hour2, description: t.deeperWalk },
                  { value: 180, label: t.hour3, description: t.moreWalk },
                  { value: 240, label: t.halfDay, description: t.relaxedWalk },
                ]}
                selected={[minutes]}
                onSelect={setMinutes}
              />
              <View style={styles.deadline}>
                <AppText variant="label">{t.deadlineQuestion}</AppText>
                <AppText variant="metadata" style={styles.muted}>{t.deadlineHelp}</AppText>
              </View>
              <ReturnByTimePicker
                label={t.returnBy}
                value={returnBy}
                onChangeText={setReturnBy}
                placeholder={translate(locale, "planner.timePlaceholder")}
                suggestedMinutes={minutes}
              />
            </>
          ) : step === 2 ? (
            <>
              <WalkChoices
                label={t.interests}
                help={t.interestsHelp}
                multiple
                interestGrid
                options={(Object.keys(interestTags) as Interest[]).map(
                  (value) => ({
                    value,
                    label: t[value],
                    description: ({
                      en: { history: "Discover the past", architecture: "Iconic buildings", "hidden-gems": "Secret local spots", nature: "Parks & gardens", food: "Local flavors", culture: "Art & traditions", family: "Fun for everyone" },
                      de: { history: "Geschichte entdecken", architecture: "Besondere Bauwerke", "hidden-gems": "Geheime Lieblingsorte", nature: "Parks & Gärten", food: "Lokale Spezialitäten", culture: "Kunst & Traditionen", family: "Für Groß und Klein" },
                      da: { history: "Udforsk historien", architecture: "Ikoniske bygninger", "hidden-gems": "Skjulte perler", nature: "Parker og haver", food: "Lokale smage", culture: "Kunst og traditioner", family: "For hele familien" },
                      sv: { history: "Upptäck historien", architecture: "Kända byggnader", "hidden-gems": "Dolda pärlor", nature: "Parker och trädgårdar", food: "Lokala smaker", culture: "Konst och traditioner", family: "För hela familjen" },
                      nl: { history: "Ontdek het verleden", architecture: "Bijzondere gebouwen", "hidden-gems": "Verborgen parels", nature: "Parken en tuinen", food: "Lokale smaken", culture: "Kunst en tradities", family: "Voor het hele gezin" },
                      es: { history: "Descubre el pasado", architecture: "Edificios emblemáticos", "hidden-gems": "Rincones secretos", nature: "Parques y jardines", food: "Sabores locales", culture: "Arte y tradiciones", family: "Para toda la familia" },
                      ar: { history: "اكتشف التاريخ", architecture: "مبانٍ مميزة", "hidden-gems": "أماكن خفية", nature: "حدائق وطبيعة", food: "نكهات محلية", culture: "فن وتقاليد", family: "للأسرة كلها" },
                    } as Record<string, Record<Interest, string>>)[locale]?.[value] ?? "",
                  }),
                )}
                selected={interests}
                onSelect={(key) =>
                  setInterests((v) =>
                    v.includes(key) ? v.filter((k) => k !== key) : [...v, key],
                  )
                }
              />
              {preferenceControls}
            </>
          ) : (
            <>
              {newDraft ? <>
                <AppText variant="label">{t.interests}: {interests.map(value => t[value]).join(", ")}</AppText>
                <AppText variant="metadata">{duration(minutes)}{returnBy ? ` · ${t.returnBy}: ${returnBy}` : ""}</AppText>
                <PrimaryButton tone="secondary" wrapLabel label={plannerNavigationCopy[locale].editInterests} onPress={() => { setEditingInterests(true); setCursor("interests"); }} />
                {preferenceControls}
              </> : null}
              <SectionTitle>{t.start}</SectionTitle>
              <PressableSurface
                accessibilityRole="button"
                accessibilityLabel={t.current}
                accessibilityState={{ selected: startMode === "gps" }}
                disabled={locating}
                onPress={() => void locate()}
                style={{
                  minHeight: 70, flexDirection: "row", alignItems: "center",
                  gap: 12, padding: 14, borderWidth: 1,
                  borderColor: startMode === "gps" ? colors.primary : colors.border,
                  backgroundColor: startMode === "gps" ? colors.primarySoft : colors.surface,
                  borderRadius: 14,
                }}
              >
                <NativeIcon ios="location.fill" android="my_location" size={21} color={colors.primary} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <AppText variant="label" style={{ color: colors.text }}>{t.current}</AppText>
                  {locating ? <AppText variant="metadata" style={{ color: colors.textMuted }}>{t.gpsHelp}</AppText> : null}
                </View>
                <NativeIcon ios={startMode === "gps" ? "checkmark.circle.fill" : "circle"} android={startMode === "gps" ? "check_circle" : "radio_button_unchecked"} size={20} color={startMode === "gps" ? colors.primary : colors.borderStrong} />
              </PressableSurface>
              <WalkPlacePicker
                label={t.choosePlace}
                startChoice
                active={startMode === "place"}
                options={options}
                selected={[startSlug]}
                onSelect={(slug) => {
                  setStartSlug(slug);
                  setStartMode("place");
                }}
              />
              <WalkChoices
                label={t.end}
                variant="radio"
                options={(["anywhere", "loop", "destination"] as const).map(
                  (value) => ({ value, label: t[value] }),
                )}
                selected={[endMode]}
                onSelect={setEndMode}
              />
              {endMode === "destination" ? (
                <WalkPlacePicker
                  label={t.destination}
                  options={options}
                  selected={[endSlug]}
                  onSelect={setEndSlug}
                />
              ) : null}

            </>
          )}
          {!eligible.length ? <StatusMessage>{t.empty}</StatusMessage> : null}
        </>
      ) : null}
      {journey && route && (stage === "preview" || stage === "active") ? (
        <>
          {stage === "preview" ? (
            <V2Hero compact title={t.preview} subtitle={nativeCityName(citySlug, cityName, locale)} />
          ) : !isLiveActive ? (
            <View style={styles.activeHeading}>
              {current ? (
                <AppText variant="caption" style={styles.eyebrow}>
                  {messages.stopProgress
                    ?.replace("{current}", String(journey.visited.length + 1))
                    .replace(
                      "{total}",
                      String(journey.visited.length + journey.remaining.length),
                    )}
                </AppText>
              ) : null}
              <SectionTitle>
                {current
                  ? nativePlaceName(citySlug, current.slug, current.content.name, locale)
                  : journey.takeBack
                    ? finishNameFor(journey) ?? t.destination
                    : t.remaining}
              </SectionTitle>
              {current ? (
                <AppText numberOfLines={1} style={styles.muted}>
                  {current.content.shortDescription}
                </AppText>
              ) : null}
            </View>
          ) : null}
          {stage === "active" ? (
            <>
              {current ? (
                <View style={styles.currentStopPanel}>
                  <View style={styles.currentActions}>
                    {[
                      {
                        label: t.listen,
                        ios: "headphones",
                        android: "headphones",
                        focus: "audio",
                      },
                      {
                        label: t.read,
                        ios: "book",
                        android: "menu_book",
                        focus: "story",
                      },
                    ].map((action) => (
                      <Link
                        key={action.focus}
                        push
                        href={{
                          pathname: "/city/[citySlug]/place/[placeSlug]",
                          params: {
                            citySlug,
                            placeSlug: current.slug,
                            focus: action.focus,
                          },
                        }}
                        asChild
                      >
                        <PrimaryButton
                          compact
                          style={styles.currentAction}
                          wrapLabel
                          tone="secondary"
                          label={action.label}
                          leadingIcon={
                            <NativeIcon
                              ios={action.ios as "headphones" | "book"}
                              android={
                                action.android as "headphones" | "menu_book"
                              }
                            />
                          }
                        />
                      </Link>
                    ))}
                    <Link
                      push
                      href={{
                        pathname: "/city/[citySlug]/guide/[placeSlug]",
                        params: { citySlug, placeSlug: current.slug },
                      }}
                      asChild
                    >
                      <PrimaryButton
                        compact
                        style={styles.currentAction}
                        wrapLabel
                        tone="secondary"
                        label={t.ask}
                        leadingIcon={
                          <NativeIcon ios="sparkles" android="auto_awesome" />
                        }
                      />
                    </Link>
                  </View>
                  <View style={styles.progressActions}>
                    <PrimaryButton
                      style={styles.flex}
                      label={t.visited}
                      busy={updating}
                      leadingIcon={<NativeIcon ios="checkmark.circle" android="check_circle" color={colors.surface} />}
                      onPress={() =>
                        void update(advanceWalk(journey, current, true))
                      }
                    />
                    <PrimaryButton
                      style={styles.flex}
                      label={t.skip}
                      tone="secondary"
                      disabled={updating}
                      leadingIcon={<NativeIcon ios="forward.end" android="skip_next" color={colors.primary} />}
                      onPress={() => {
                        setProposalKind("adaptation");
                        setProposed(
                          measureWalk(
                            route.places.slice(1),
                            journey.position,
                            journey.finish,
                          ),
                        );
                      }}
                    />
                  </View>
                </View>
              ) : null}

              {!livePresentation ? (
                <PrimaryButton
                  label={translate(locale, "liveWalk.continueWalk")}
                  disabled={!liveNavigationTarget}
                  onPress={() => {
                    if (liveNavigationTarget) void navigate(liveNavigationTarget);
                  }}
                />
              ) : null}

            </>
          ) : null}
          {stage === "preview" ? summary(route) : null}
          {stage === "preview" ? <View
            style={[
              styles.returnCard,
              deadline && eta > deadline ? styles.lateCard : undefined,
            ]}
          >
            <NativeIcon
              ios="clock"
              android="schedule"
              color={
                deadline && eta > deadline ? colors.warning : colors.success
              }
              size={20}
            />
            <View style={styles.flex}>
              <AppText variant="label">
                {t.eta.replace("{time}", clock(eta))}
              </AppText>
              {deadline ? (
                <AppText variant="metadata" style={styles.muted}>
                  {t.buffer
                    .replace("{time}", clock(deadline))
                    .replace(
                      "{minutes}",
                      String(Math.floor((deadline - eta) / 60000)),
                    )}
                </AppText>
              ) : null}
            </View>
          </View> : null}
          {stage === "preview" && deadline && eta > deadline ? (
            <StatusMessage>{t.late}</StatusMessage>
          ) : null}
          {stage === "active" && !isLiveActive ? (
            <PrimaryButton
              label={showMap ? translate(locale, "planner.showLess") : t.map}
              tone="secondary"
              onPress={() => setShowMap((value) => !value)}
              leadingIcon={<NativeIcon ios="map" android="map" color={colors.primary} />}
            />
          ) : null}
          {stage === "preview" || stage === "active" ? (
            <NativeCityMap
              citySlug={citySlug}
              places={route.places}
              routeStart={journey.position}
              routeFinish={journey.finish}
              currentSlug={current?.slug}
              compact={stage === "preview" || (stage === "active" && isLiveActive)}
              previewCompact={stage === "active" && !isLiveActive && !showMap}
              liveFocus={isLiveActive}
              followUserLocation={stage === "active" && activeMode === "live" && premium.active}
              onLocation={(point) => {
                if (stage === "active" && activeMode === "live" && premium.active) {
                  setForegroundPoint(point);
                  setJourney((currentJourney) =>
                    currentJourney?.id === journey.id
                      ? { ...currentJourney, position: point }
                      : currentJourney,
                  );
                  void publishForegroundLiveWalkLocation(point);
                }
              }}
            />
          ) : null}
          {stage === "preview" ? (
            <>
              {startStatus === "loading" ? <CitywalkLoading compact label={discoveryCopy(locale).loadingWalkContent} /> :
                startStatus !== "ready" ? <StatusMessage>{startStatus === "empty" ? t.emptyHelp : t.planContentUnavailable}</StatusMessage> : null}
              <PrimaryButton
                wrapLabel
                label={t.startWalk}
                disabled={startStatus !== "ready"}
                busy={updating}
                leadingIcon={<NativeIcon ios="map" android="map" color={colors.surface} />}
                onPress={() => void start("basic")}
              />
              {premium.active || canOfferPremium ? <PrimaryButton
                wrapLabel
                label={translate(locale, "liveWalk.turnOn")}
                tone="secondary"
                disabled={startStatus !== "ready"}
                busy={updating}
                leadingIcon={
                  <NativeIcon
                    ios={premium.active ? "location.fill" : "lock.fill"}
                    android={premium.active ? "near_me" : "lock"}
                    color={colors.primary}
                  />
                }
                onPress={() => premium.active ? void start("live") : unlockPremium()}
              /> : null}
              {itinerary(route.places, true, true, true)}
              {saveFeedback}
              <View style={styles.actionRow}>
                <PrimaryButton
                  style={styles.flex}
                  label={t.customize}
                  tone="secondary"
                  onPress={customize}
                />
                <PrimaryButton
                  style={styles.flex}
                  label={saveLabel}
                  disabled={saveStatus !== "ready" || account.loading || savedState === "saved"}
                  busy={saving}
                  tone="secondary"
                  onPress={() => void save()}
                />
              </View>
              <PressableSurface
                accessibilityRole="link"
                accessibilityLabel={translate(locale, "feedback.rowTitle")}
                onPress={() => router.navigate({ pathname: "/feedback", params: { area: "walk_plan", screen: "walk-plan" } })}
                style={styles.feedbackLink}
              >
                <AppText variant="label" style={styles.feedbackLinkText}>{translate(locale, "feedback.rowTitle")}</AppText>
              </PressableSurface>
            </>
          ) : (
            <>
              {livePresentation ? (
                <NativeLiveWalkCard presentation={livePresentation} partnerFree={partnerFree} />
              ) : null}
              {!isLiveActive && !premium.active && canOfferPremium ? (
                <PressableSurface
                  accessibilityRole="button"
                  accessibilityLabel={t.tripControls}
                  accessibilityState={{ expanded: showActiveExtras }}
                  onPress={() => setShowActiveExtras((value) => !value)}
                  style={styles.liveItineraryToggle}
                >
                  <AppText variant="label" style={styles.liveItineraryLabel}>{t.tripControls} · {translate(locale, "liveWalk.turnOn")}</AppText>
                  <AppText style={styles.liveItineraryIndicator}>{showActiveExtras ? "−" : "+"}</AppText>
                </PressableSurface>
              ) : null}
              {isLiveActive || premium.active || showActiveExtras ? (
                <>
              {activeMode === "basic" ? (
                <PrimaryButton
                  label={translate(locale, "liveWalk.turnOn")}
                  tone="secondary"
                  busy={liveBusy}
                  onPress={() => premium.active ? void toggleLiveWalk() : unlockPremium()}
                  leadingIcon={
                    <NativeIcon
                      ios={premium.active ? "sparkles" : "lock.fill"}
                      android={premium.active ? "auto_awesome" : "lock"}
                      color={colors.primary}
                    />
                  }
                />
              ) : Platform.OS === "ios" && premium.active && !liveSession?.enabled ? (
                <>
                  <AppText variant="metadata" style={styles.muted}>
                    {translate(locale, "liveWalk.permissionHelp")}
                  </AppText>
                  <PrimaryButton
                    label={translate(locale, "liveWalk.turnOn")}
                    busy={liveBusy}
                    onPress={() => void toggleLiveWalk()}
                  />
                </>
              ) : null}
              {!isLiveActive ? (
                <>
                  <AppText variant="label" style={styles.routeLabel}>
                    {t.tripControls}
                  </AppText>
                  {premium.active ? (
                    <View style={styles.controls}>
                      <PrimaryButton
                        compact
                        style={styles.control}
                        wrapLabel
                        tone="secondary"
                        label={t.add}
                        disabled={journey.takeBack === true}
                        onPress={() => {
                          setProposalKind("adaptation");
                          setProposalMessage("");
                          setPanel("add");
                        }}
                        leadingIcon={<NativeIcon ios="plus" android="add" />}
                      />
                      <PrimaryButton
                        compact
                        style={styles.control}
                        wrapLabel
                        tone="secondary"
                        label={t.shorten}
                        disabled={!current || journey.takeBack === true}
                        onPress={shorten}
                        leadingIcon={
                          <NativeIcon
                            ios="arrow.triangle.branch"
                            android="alt_route"
                          />
                        }
                      />
                      <PrimaryButton
                        compact
                        style={styles.control}
                        wrapLabel
                        tone="secondary"
                        label={t.takeBack}
                        onPress={() => setPanel("back")}
                        leadingIcon={
                          <NativeIcon ios="arrow.uturn.backward" android="undo" />
                        }
                      />
                    </View>
                  ) : (
                    <View style={styles.section}>
                      <AppText variant="metadata" style={styles.muted}>
                        {translate(locale, "premium.benefitAdapt")} ·{" "}
                        {translate(locale, "premium.benefitBackOnTime")}
                      </AppText>
                      <PrimaryButton
                        compact
                        wrapLabel
                        tone="secondary"
                        label={translate(locale, "premium.unlock")}
                        onPress={unlockPremium}
                        leadingIcon={<NativeIcon ios="sparkles" android="auto_awesome" />}
                      />
                    </View>
                  )}
                </>
              ) : null}

                </>
              ) : null}
              {route.places.length ? (
                isLiveActive ? (
                  <View style={styles.liveItinerary}>
                    <PressableSurface
                      accessibilityRole="button"
                      accessibilityLabel={t.itinerary}
                      accessibilityState={{ expanded: showLiveItinerary }}
                      style={styles.liveItineraryToggle}
                      onPress={() => setShowLiveItinerary((value) => !value)}
                    >
                      <AppText variant="label" style={styles.liveItineraryLabel}>
                        {t.itinerary} · {route.places.length} {t.stops}
                      </AppText>
                      <AppText style={styles.liveItineraryIndicator}>
                        {showLiveItinerary ? "−" : "+"}
                      </AppText>
                    </PressableSurface>
                    {showLiveItinerary ? itinerary(route.places, true, true, true) : null}
                  </View>
                ) : itinerary(route.places, true, true, true)
              ) : null}

              {isLiveActive ? (
                <PressableSurface
                  accessibilityRole="button"
                  accessibilityLabel={t.tripControls}
                  accessibilityState={{ expanded: showManageWalk }}
                  style={styles.liveOverflowButton}
                  onPress={() => setShowManageWalk((value) => !value)}
                >
                  <AppText style={styles.liveOverflowText}>•••</AppText>
                </PressableSurface>
              ) : (
                <PrimaryButton
                  label={translate(locale, "liveWalk.manageWalk")}
                  tone="secondary"
                  onPress={() => setShowManageWalk((value) => !value)}
                />
              )}
              {showManageWalk && !isLiveActive ? (
                <View style={styles.section}>
                    {saveFeedback}
                    <PrimaryButton
                      label={saveLabel}
                      disabled={
                        saveStatus !== "ready" ||
                        account.loading ||
                        savedState === "saved"
                      }
                      busy={saving}
                      tone="secondary"
                      onPress={() => void save()}
                    />
                    <PrimaryButton
                      label={t.rebuild}
                      tone="secondary"
                      busy={updating}
                      onPress={() => void requestRebuild()}
                    />
                    {premium.active && activeMode === "live" && liveSession?.enabled ? (
                      <PrimaryButton
                        label={translate(locale, "liveWalk.turnOff")}
                        tone="secondary"
                        busy={liveBusy}
                        onPress={() => void toggleLiveWalk()}
                      />
                    ) : null}
                  </View>
              ) : null}

              {!isLiveActive ? (
                <PrimaryButton
                  label={t.finish}
                  tone="secondary"
                  busy={updating}
                  onPress={() => {
                    const next = {
                      ...journey,
                      finishedAt: Date.now(),
                      historyDistance:
                        journey.historyDistance +
                        (!current && journey.finish
                          ? (calculateDistanceMeters(
                              journey.position,
                              journey.finish,
                            ) ?? 0)
                          : 0),
                    };
                    void update(next).then(async (ok) => {
                      if (!ok) return;
                      await completeCitywalkLiveWalk();
                      setLiveSession(undefined);
                      setActiveMode("basic");
                      setStage("finished");
                      void captureNativeMarketingFunnelEvent("walk_completed", citySlug);
                    });
                  }}
                />
              ) : null}

              {(typeof __DEV__ !== "undefined" ? __DEV__ : process.env.NODE_ENV !== "production") && activeMode === "live" ? (
                <>
                  <PrimaryButton
                    label={translate(locale, "liveWalk.inspect")}
                    tone="secondary"
                    onPress={() => void inspectLiveWalk()}
                  />
                  {showLiveInspect && liveInspect ? (
                    <AppText selectable variant="caption" style={styles.diagnostic}>
                      {liveInspect}
                    </AppText>
                  ) : null}
                </>
              ) : null}
            </>
          )}
          {stage === "preview" ? (
            <PressableSurface
              accessibilityRole="button"
              accessibilityLabel={t.rebuild}
              style={styles.tertiaryAction}
              disabled={updating}
              onPress={() => void requestRebuild()}
            >
              <AppText variant="label" style={styles.tertiaryText}>{t.rebuild}</AppText>
            </PressableSurface>
          ) : null}
        </>
      ) : null}
      {journey && stage === "finished" ? (
        <>
          <View style={styles.finishCheck}>
            <NativeIcon
              ios="checkmark"
              android="check"
              color={colors.success}
              size={38}
            />
          </View>
          <AppText variant="caption" style={styles.eyebrow}>
            {translate(locale, "trips.tripComplete")}
          </AppText>
          <SectionTitle>{t.finished.replace("{city}", nativeCityName(citySlug, cityName, locale))}</SectionTitle>
          <MetricSummary
            items={[
              {
                label: t.timeExplored,
                value: duration(
                  ((journey.finishedAt ?? now) - journey.startedAt) / 60000,
                ),
              },
              { label: t.distance, value: distance(journey.historyDistance) },
              { label: t.stops, value: String(journey.visited.length) },
            ]}
          />
          <PublicStoreReview journey={journey} onSettled={reviewDidSettle} />
          {reviewSettled === journey.id && showPrivateFeedback !== journey.id ? <PrimaryButton compact wrapLabel tone="secondary"
            label={translate(locale, "complete.feedback")} onPress={() => setShowPrivateFeedback(journey.id)} /> : null}
          {showPrivateFeedback === journey.id ? <>
          <WalkChoices
            label={translate(locale, "complete.ratingQuestion")}
            options={[1, 2, 3, 4, 5].map((value) => ({
              value: String(value),
              label: `${value} ★`,
            }))}
            selected={rating}
            onSelect={(value) => void feedback("rating", value)}
          />
          <WalkChoices
            label={t.fit}
            options={[
              { value: "yes", label: t.yes },
              { value: "no", label: t.no },
            ]}
            selected={fit}
            onSelect={(value) => void feedback("fit", value)}
          />
          {feedbackSaving ? <PrimaryButton label={uxCopy(locale).saving} busy disabled /> : null}
          </> : null}
          <PrimaryButton
            wrapLabel
            label={t.share}
            onPress={() => {
              void Share.share({
                message: `${t.finished.replace("{city}", nativeCityName(citySlug, cityName, locale))}\n${named(
                  journey.visited,
                )
                  .map((p) => nativePlaceName(citySlug, p.slug, p.content.name, locale))
                  .join(" · ")}`,
              }).catch(() => setMessage(t.shareFailed));
            }}
          />
          {journey.visited.length ? (
            itinerary(named(journey.visited), true, false, true)
          ) : (
            <AppText>{t.noVisited}</AppText>
          )}
          {saveFeedback}
          <PrimaryButton
            wrapLabel
            label={saveLabel}
            disabled={saveStatus !== "ready" || account.loading || savedState === "saved"}
            busy={saving}
            tone="secondary"
            onPress={() => void save()}
          />
          <PrimaryButton
            wrapLabel
            tone="secondary"
            label={t.backCity}
            onPress={() =>
              router.replace({
                pathname: "/city/[citySlug]",
                params: { citySlug },
              })
            }
          />
        </>
      ) : null}
      <Modal
        visible={isLiveActive && showManageWalk}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowManageWalk(false)}
      >
        <Screen includeTopSafeArea navigation={false} brand={false}>
          <SectionTitle>{t.tripControls}</SectionTitle>
          <View style={styles.liveMenu}>
            <PrimaryButton
              wrapLabel
              tone="secondary"
              label={t.add}
              disabled={journey?.takeBack === true}
              onPress={() => {
                setShowManageWalk(false);
                setProposalKind("adaptation");
                setProposalMessage("");
                setPanel("add");
              }}
              leadingIcon={<NativeIcon ios="plus" android="add" />}
            />
            <PrimaryButton
              wrapLabel
              tone="secondary"
              label={t.shorten}
              disabled={!current || journey?.takeBack === true}
              onPress={() => {
                setShowManageWalk(false);
                shorten();
              }}
              leadingIcon={
                <NativeIcon ios="arrow.triangle.branch" android="alt_route" />
              }
            />
            <PrimaryButton
              wrapLabel
              tone="secondary"
              label={t.takeBack}
              onPress={() => {
                setShowManageWalk(false);
                setPanel("back");
              }}
              leadingIcon={
                <NativeIcon ios="arrow.uturn.backward" android="undo" />
              }
            />
            <PrimaryButton
              wrapLabel
              tone="secondary"
              label={t.finish}
              busy={updating}
              onPress={() => {
                if (!journey) return;
                const next = {
                  ...journey,
                  finishedAt: Date.now(),
                  historyDistance:
                    journey.historyDistance +
                    (!current && journey.finish
                      ? (calculateDistanceMeters(
                          journey.position,
                          journey.finish,
                        ) ?? 0)
                      : 0),
                };
                void update(next).then(async (ok) => {
                  if (!ok) return;
                  await completeCitywalkLiveWalk();
                  setLiveSession(undefined);
                  setActiveMode("basic");
                  setShowManageWalk(false);
                  setStage("finished");
                      void captureNativeMarketingFunnelEvent("walk_completed", citySlug);
                });
              }}
            />
            <PrimaryButton
              wrapLabel
              tone="secondary"
              label={translate(locale, "common.close")}
              onPress={() => setShowManageWalk(false)}
            />
          </View>
        </Screen>
      </Modal>
      <SaveAccountGate visible={saveGate} onClose={() => setSaveGate(false)} />
      <Modal visible={!!rebuildConfirmation} animationType="slide" presentationStyle="pageSheet"
        onRequestClose={() => { if (!updateLock.current) setRebuildConfirmation(undefined); }}>
        <Screen includeTopSafeArea navigation={false} brand={false}>
          <SectionTitle>{t.rebuild}</SectionTitle>
          <AppText>{t.rebuildHelp}</AppText>
          {message ? <StatusMessage>{message}</StatusMessage> : null}
          <PrimaryButton label={t.confirm} busy={updating} onPress={() => void rebuild()} />
          <PrimaryButton label={translate(locale, "common.cancel")} tone="secondary" disabled={updating}
            onPress={() => setRebuildConfirmation(undefined)} />
        </Screen>
      </Modal>
      <Modal
        visible={(premium.active && (panel === "add" || panel === "back")) || !!proposed}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => {
          setPanel(undefined);
          setProposed(undefined);
          setProposalKind("adaptation");
          setProposalMessage("");
        }}
      >
        <Screen includeTopSafeArea navigation={false} brand={false}
          footer={panel === "add" ? <>
            {proposalMessage ? <StatusMessage>{proposalMessage}</StatusMessage> : null}
            <PrimaryButton tone="secondary" label={translate(locale, "common.close")}
              onPress={() => { setPanel(undefined); setProposalMessage(""); }} />
          </> : undefined}>
          {panel === "add" && journey ? <>
            <WalkChoices label={t.add} variant="radio"
              options={addOptions}
              selected={[]} onSelect={add} />
            {!addOptions.length ?
              <StatusMessage>{t.noEligible}</StatusMessage> : null}
          </> : panel === "back" && journey ? <>
            <SectionTitle>{t.takeBack}</SectionTitle>
            <PrimaryButton
              label={t.tripStart}
              onPress={() => back(journey.settings.start)}
            />
            <WalkPlacePicker
              label={t.destination}
              options={options}
              selected={[]}
              onSelect={(slug) => {
                const place = places.find((candidate) => candidate.slug === slug);
                if (place) back(place.coordinates);
              }}
            />
            <PrimaryButton
              tone="secondary"
              label={translate(locale, "common.close")}
              onPress={() => setPanel(undefined)}
            />
          </> : <>
          <SectionTitle>{t.confirm}</SectionTitle>
          <AppText>{t.changeHelp}</AppText>
          {proposed ? (
            <>
              {summary(proposed)}
              {itinerary(proposed.places, false)}
              <AppText>
                {t.eta.replace("{time}", clock(now + proposed.minutes * 60000))}
              </AppText>
            </>
          ) : null}
          {proposalMessage ? (
            <StatusMessage>{proposalMessage}</StatusMessage>
          ) : null}
          <PrimaryButton
            wrapLabel
            label={t.confirm}
            busy={updating}
            onPress={() => {
              if (!journey || !proposed) return;
              const etaAtConfirm = Date.now() + proposed.minutes * 60000;
              // A deadline may pass while the review sheet is open; show the warning, never hide it.
              if (
                journey.settings.deadline &&
                etaAtConfirm > journey.settings.deadline &&
                !proposalMessage
              ) {
                setProposalMessage(t.late);
                return;
              }
              const next: WalkJourney = {
                ...journey,
                remaining: proposed.places.map((p) => p.slug),
                finish: proposed.finish,
                takeBack: proposalKind === "take_back",
              };
              void update(
                next,
                stage === "preview" ? "preview" : "active",
                stage === "active",
              ).then((ok) => {
                if (ok) {
                  setProposed(undefined);
                  setProposalKind("adaptation");
                  setProposalMessage("");
                } else {
                  setProposalMessage(messages.tripSaveFailed);
                }
              });
            }}
          />
          <PrimaryButton
            wrapLabel
            tone="secondary"
            label={t.keep}
            onPress={() => {
              setProposed(undefined);
              setProposalKind("adaptation");
              setProposalMessage("");
            }}
          />
          </>}
        </Screen>
      </Modal>
    </Screen>
  );
}
