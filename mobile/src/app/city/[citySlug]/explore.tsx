import { seasonalStatus } from "../../../../../packages/traveler-core/src/seasonalWindow";
import { exteriorOnlyLabel, seasonalLabel, seasonalOpeningLabel } from "../../../components/SeasonalCityLinks";
import { useCallback, useRef, useState } from "react";
import { t as translate } from "@citywalk/i18n";
import { Link, router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { calculateDistanceMeters } from "@citywalk/traveler-core";
import { Platform, StyleSheet, View, useWindowDimensions } from "react-native";

import { walkCopy } from "@citywalk/traveler-core/walkCopy";
import type { PublicCitySummaryResponse, PublicPlaceCard } from "../../../lib/api/contracts";
import { ContentRecovery } from "../../../components/ContentRecovery";
import { CitywalkLoading } from "../../../components/CitywalkLoading";
import { PlaceBadges } from "../../../components/PlaceBadges";
import { practicalKindIcons } from "../../../lib/practicalPresentation";
import { PlacePhotoCredit } from "../../../components/PlacePhotoCredit";
import { NativeCityMap } from "../../../components/NativeCityMap";
import { NativeContentImage as Image } from "../../../components/NativeContentImage";
import { NativeIcon } from "../../../components/NativeIcon";
import { WalkMembershipControl } from "../../../components/WalkMembershipControl";
import { WalkChoices } from "../../../components/WalkControls";
import {
  AppText,
  EmptyState,
  FullBleedScreen,
  PressableSurface,
  PrimaryButton,
  Screen,
  VirtualizedScreen,
  StatusMessage,
} from "../../../components/ui";
import { discoveryCopy } from "../../../design/discoveryCopy";
import { searchCopy } from "../../../design/searchCopy";
import {
  nativeContentTextStyle,
  nativeRowStyle,
  nativeTextBlock,
} from "../../../design/rtlPresentation";
import { colors, motion, shadows } from "../../../design/tokens";
import { prefetchPublicPlace, usePublicCity } from "../../../hooks/usePublicContent";
import { citywalkApi } from "../../../lib/api/instance";
import { MapPhotoPin } from "../../../components/MapPhotoPin";
import { CityPassMapButton } from "../../../components/CityPassMapButton";
import { explorePhotography } from "../../../lib/explorePhotography";
import { loadSavedPlaces, toggleSavedPlace } from "../../../lib/walkStorage";
import { useResponsiveTextLayout } from "../../../design/responsiveText";
import { nativeCityName, nativePlaceName } from "../../../lib/displayNames";
import { triggerCitywalkHaptic } from "../../../lib/haptics";
import { parseCityRouteIdentity } from "../../../lib/routing";
import { useNativeLocale } from "../../../localization/LocaleProvider";

export default function ExploreScreen() {
  const params = useLocalSearchParams<{ citySlug?: string | string[]; seasonal?: string; view?: string }>();
  const identity = parseCityRouteIdentity(params.citySlug);
  const { locale, messages } = useNativeLocale();
  const cityState = usePublicCity(identity?.citySlug ?? "invalid", locale);

  if (!identity) {
    return (
      <Screen brand={false}>
        <StatusMessage>{messages.unavailable}</StatusMessage>
      </Screen>
    );
  }
  if (cityState.status === "loading") {
    return (
      <Screen brand={false}>
        <CitywalkLoading variant="city" />
      </Screen>
    );
  }
  if (cityState.status === "error") {
    return (
      <Screen brand={false}>
        <ContentRecovery retry={cityState.retry} cityUnavailable={cityState.removed} citySlug={identity.citySlug} />
      </Screen>
    );
  }

  return <ExploreContent key={`${cityState.data.city.slug}:${params.view === "map" ? "map" : "list"}`} data={cityState.data} seasonalOnly={params.seasonal === "1"} initialView={params.view === "map" ? "map" : "list"} />;
}

function ExploreContent({ data: { city, places, seasonalExperiences = [] }, seasonalOnly, initialView }: { data: PublicCitySummaryResponse; seasonalOnly: boolean; initialView: "list" | "map" }) {
  const { direction, locale, messages } = useNativeLocale();
  const labels = discoveryCopy(locale), t = walkCopy(locale), searchLabels = searchCopy(locale);
  const { expanded } = useResponsiveTextLayout();
  const { fontScale } = useWindowDimensions();
  const [category, setCategory] = useState<"all" | "see" | "eat" | "fun">("all");
  const [view, setView] = useState<"list" | "map">(initialView);
  // Set only after the traveler presses the map's location button; never asked silently.
  const [here, setHere] = useState<{ lat: number; lng: number }>();
  const nearCopy = {
    de: { title: "In deiner Nähe", all: "Alle {n} ansehen" }, en: { title: "Near you", all: "See all {n}" },
    da: { title: "Tæt på dig", all: "Se alle {n}" }, es: { title: "Cerca de ti", all: "Ver los {n}" },
    nl: { title: "In je buurt", all: "Bekijk alle {n}" }, sv: { title: "Nära dig", all: "Visa alla {n}" },
    ar: { title: "بالقرب منك", all: "عرض الكل ({n})" },
  }[locale];
  const [saved, setSaved] = useState<Set<string>>(new Set());
  const [saveReady, setSaveReady] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const locks = useRef(new Set<string>());
  const saveEpoch = useRef(0);
  const reloadSaved = useCallback(() => {
    const epoch = ++saveEpoch.current;
    setSaveReady(false);
    void loadSavedPlaces().then(items => {
      if (epoch === saveEpoch.current) {
        setSaved(new Set(items.filter(item => item.citySlug === city.slug).map(item => item.slug)));
        setSaveReady(true);
        setSaveError(false);
      }
    }).catch(() => { if (epoch === saveEpoch.current) setSaveError(true); });
  }, [city.slug]);
  useFocusEffect(useCallback(() => {
    reloadSaved();
    return () => { saveEpoch.current++; };
  }, [reloadSaved]));
  async function save(place: PublicPlaceCard) {
    if (!saveReady || locks.current.has(place.slug)) return;
    locks.current.add(place.slug); setBusy(new Set(locks.current)); setSaveError(false);
    try {
      const selected = await toggleSavedPlace({ citySlug: city.slug, slug: place.slug, name: place.content.name });
      setSaved(current => { const next = new Set(current); if (selected) next.add(place.slug); else next.delete(place.slug); return next; });
    } catch { setSaveError(true); }
    finally { locks.current.delete(place.slug); setBusy(new Set(locks.current)); }
  }
  const seasonalSlugs = new Set(seasonalExperiences.map(place => place.slug));
  const visiblePlaces = (seasonalOnly ? seasonalExperiences : [...seasonalExperiences, ...places.filter(place => !seasonalSlugs.has(place.slug))])
    .filter(place => category === "all" || place.category === category);
  const nearest = here ? [...visiblePlaces].sort((a, b) => (calculateDistanceMeters(here, a.coordinates) ?? Infinity) - (calculateDistanceMeters(here, b.coordinates) ?? Infinity))[0] : undefined;
  if (view === "map") return <FullBleedMap city={city} places={visiblePlaces} category={category} setCategory={setCategory}
    nearest={nearest} nearCopy={nearCopy} setHere={setHere} onSeeAll={() => setView("list")} />;
  return <VirtualizedScreen
    key={`explore-${fontScale}`}
    navigationLabelMaxFontSizeMultiplier={1.4}
    brandVariant="city-hub"
    data={visiblePlaces}
    keyExtractor={place => place.slug}
    contentContainerStyle={styles.content}
    ListHeaderComponent={<View style={styles.header}>
      <View style={styles.intro}>
        <AppText accessibilityRole="header" style={[styles.title, fontScale > 1.5 && { fontSize: 24, lineHeight: 30 }, fontScale > 2.5 && { fontSize: 15, lineHeight: 21 }]}>{t.explore}</AppText>
        <Link href={{ pathname: "/", params: { section: "cities", destination: "explore" } }} asChild>
          <PressableSurface accessibilityRole="link" style={StyleSheet.flatten([styles.search, nativeRowStyle(direction)])}>
            <NativeIcon ios="mappin.circle" android="place" color={colors.textMuted} size={19} />
            <AppText style={styles.searchLabel}>{nativeCityName(city.slug, city.content.name, locale)}</AppText>
            <NativeIcon ios="chevron.down" android="expand_more" color={colors.textMuted} size={16} />
          </PressableSurface>
        </Link>
        <Link href={{ pathname: "/city/[citySlug]/search", params: { citySlug: city.slug } }} asChild>
          <PressableSurface accessibilityLabel={searchLabels.placeholder} accessibilityRole="link" style={StyleSheet.flatten([styles.search, nativeRowStyle(direction)])}>
            <NativeIcon ios="magnifyingglass" android="search" color={colors.textMuted} size={19} />
            <AppText numberOfLines={expanded ? undefined : 1} style={styles.searchLabel}>{searchLabels.placeholder}</AppText>
          </PressableSurface>
        </Link>
        <WalkChoices label={messages.places} showHeading={false} compact cityHub variant="chips"
          options={(["all", "see", "eat", "fun"] as const).map(value => ({ value, label: labels[value] }))}
          selected={[category]} onSelect={setCategory} />
      </View>
      <View style={[styles.resultControls, nativeRowStyle(direction), expanded && styles.stacked]}>
        <AppText accessibilityLiveRegion="polite" variant="label" style={styles.muted}>{messages.places} · {visiblePlaces.length}</AppText>

      </View>
      {saveError ? <View style={styles.header}><StatusMessage tone="error">{messages.tripSaveFailed}</StatusMessage>{!saveReady ? <PrimaryButton tone="secondary" label={messages.retry} onPress={reloadSaved} /> : null}</View> : null}
    </View>}
    ListEmptyComponent={<EmptyState title={messages.places} description={t.noEligible} icon={<NativeIcon ios="magnifyingglass" android="search" />} />}
    renderItem={({ item: place }) => <ExplorePlaceRow citySlug={city.slug} locale={locale} place={place} visitMinutes={messages.visitMinutes} timezone={city.timezone}
      saved={saved.has(place.slug)} saveDisabled={!saveReady || busy.has(place.slug)} onSave={() => void save(place)} />}
  />;
}

const filterWord = { de: "Filter", en: "Filter", da: "Filter", es: "Filtrar", nl: "Filter", sv: "Filter", ar: "تصفية" } as const;

/** The Map tab: the map fills the screen; search, City Pass, locate button and the Near you card float on top. */
function FullBleedMap({ city, places, category, setCategory, nearest, nearCopy, setHere, onSeeAll }: Readonly<{
  city: PublicCitySummaryResponse["city"]; places: readonly PublicPlaceCard[];
  category: "all" | "see" | "eat" | "fun"; setCategory(value: "all" | "see" | "eat" | "fun"): void;
  nearest?: PublicPlaceCard; nearCopy: { title: string; all: string };
  setHere(point: { lat: number; lng: number }): void; onSeeAll(): void;
}>) {
  const { direction, locale, messages } = useNativeLocale();
  const labels = discoveryCopy(locale), searchLabels = searchCopy(locale);
  const [filterOpen, setFilterOpen] = useState(false);
  const cityName = nativeCityName(city.slug, city.content.name, locale);
  const nearestName = nearest ? nativePlaceName(city.slug, nearest.slug, nearest.content.name, locale) : "";
  const photo = nearest ? explorePhotography(city.slug, nearest, "card", locale) : undefined;
  return <FullBleedScreen>
    <View testID="map-full-bleed" style={styles.fullMap}>
      <NativeCityMap citySlug={city.slug} places={places} fill onLocation={setHere} photoPins renderPin={(place, index) => <MapPhotoPin citySlug={city.slug} place={place} index={index} locale={locale} onOpen={slug => router.navigate({ pathname: "/city/[citySlug]/place/[placeSlug]", params: { citySlug: city.slug, placeSlug: slug } })} />} />
      <View pointerEvents="box-none" style={styles.mapTop}>
        <View style={[styles.mapSearch, nativeRowStyle(direction)]}>
          <Link href={{ pathname: "/city/[citySlug]/search", params: { citySlug: city.slug } }} asChild>
            <PressableSurface accessibilityLabel={searchLabels.placeholder} accessibilityRole="link" style={StyleSheet.flatten([styles.mapSearchTap, nativeRowStyle(direction)])}>
              <NativeIcon ios="magnifyingglass" android="search" color={colors.text} size={20} />
              <AppText numberOfLines={1} style={styles.mapSearchText}>{searchLabels.placeholder}</AppText>
            </PressableSurface>
          </Link>
          <PressableSurface accessibilityRole="button" accessibilityState={{ expanded: filterOpen }} testID="map-filter-button" onPress={() => setFilterOpen(open => !open)} style={styles.filterChip}>
            <AppText variant="label" style={styles.filterChipText}>{filterWord[locale]}</AppText>
          </PressableSurface>
        </View>
        <View pointerEvents="box-none" style={styles.mapPills}><CityPassMapButton citySlug={city.slug} cityName={cityName} /></View>
        {filterOpen ? <View style={styles.mapFilters}>
          <WalkChoices label={messages.places} showHeading={false} compact cityHub variant="chips"
            options={(["all", "see", "eat", "fun"] as const).map(value => ({ value, label: labels[value] }))}
            selected={[category]} onSelect={setCategory} />
        </View> : null}
      </View>
      {nearest ? <View testID="map-near-you" style={styles.nearFloat}>
        <View style={[styles.nearHead, nativeRowStyle(direction)]}>
          <AppText accessibilityRole="header" style={styles.nearTitle}>{nearCopy.title}</AppText>
          <PressableSurface accessibilityRole="button" onPress={onSeeAll} style={styles.nearSeeAll}>
            <AppText variant="label" style={styles.nearAllText}>{nearCopy.all.replace("{n}", String(places.length))}</AppText>
          </PressableSurface>
        </View>
        <Link href={{ pathname: "/city/[citySlug]/place/[placeSlug]", params: { citySlug: city.slug, placeSlug: nearest.slug } }} asChild>
          <PressableSurface accessibilityRole="link" accessibilityLabel={`${nearCopy.title}: ${nearestName}`} style={StyleSheet.flatten([styles.nearRow, nativeRowStyle(direction)])}>
            {photo ? <Image source={photo.uri ? { uri: citywalkApi.resolveUrl(photo.uri) } : photo.source} contentFit="cover" contentPosition={photo.contentPosition} cachePolicy="memory-disk" style={styles.nearThumb} accessible={false} /> : <View style={[styles.nearThumb, styles.nearThumbEmpty]} />}
            <View style={styles.nearText}>
              <AppText style={styles.nearName} numberOfLines={2}>{nearestName}</AppText>
              <AppText variant="caption" style={styles.muted} numberOfLines={1}>{labels[nearest.category as "see" | "eat" | "fun"] ?? ""}</AppText>
            </View>
          </PressableSurface>
        </Link>
      </View> : null}
    </View>
  </FullBleedScreen>;
}

function ExplorePlaceRow({
  citySlug,
  locale,
  place,
  visitMinutes, timezone,
  saved, saveDisabled, onSave,
}: Readonly<{
  citySlug: string;
  locale: Parameters<typeof prefetchPublicPlace>[2];
  place: PublicPlaceCard;
  visitMinutes: string; timezone?: string;
  saved: boolean; saveDisabled: boolean; onSave(): void;
}>) {
  const { direction } = useNativeLocale();
  const labels = discoveryCopy(locale);
  const photo = explorePhotography(citySlug, place, "card", locale);
  const { expanded } = useResponsiveTextLayout();
  const [feedback, setFeedback] = useState("");
  const [customize, setCustomize] = useState(false);
  const name = nativePlaceName(citySlug, place.slug, place.content.name, locale);
  const now = new Date();
  const season = place.status === "seasonal" ? seasonalStatus(place.season, timezone, now) : undefined;
  const opening = season ? seasonalOpeningLabel(locale, place.season, timezone, now) : undefined;
  const textStyle = nativeContentTextStyle(locale, place.resolvedLocale);

  return (
    <View style={styles.placeShell}>
        <Link
          href={{
            pathname: "/city/[citySlug]/place/[placeSlug]",
            params: { citySlug, placeSlug: place.slug },
          }}
          asChild
        >
          <PressableSurface
            accessibilityRole="link"
            style={StyleSheet.flatten([
              styles.placeLink,
              nativeRowStyle(direction),
              expanded && styles.stacked,
            ])}
            onPress={() => {
              void triggerCitywalkHaptic("light");
            }}
            onPressIn={() => {
              void prefetchPublicPlace(citySlug, place.slug, locale).catch(
                () => undefined,
              );
            }}
          >
            {photo ? <Image
              source={photo?.uri ? { uri: citywalkApi.resolveUrl(photo.uri) } : photo?.source}
              placeholderIcon={
                place.category === "eat"
                  ? { ios: "fork.knife", android: "restaurant" }
                  : place.category === "fun"
                    ? { ios: "sparkles", android: "auto_awesome" }
                    : { ios: "mappin", android: "place" }
              }
              contentFit="cover"
              contentPosition={photo.contentPosition}
              cachePolicy="memory-disk"
              recyclingKey={`${citySlug}:${place.slug}:explore`}
              transition={motion.press}
              style={[styles.thumbnail, expanded && styles.expandedThumbnail]}
              accessible={!photo.illustration}
              accessibilityLabel={photo.illustration ? undefined : nativePlaceName(
                citySlug,
                place.slug,
                place.content.name,
                locale,
              )}
            /> : <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.thumbnail, styles.placeholder, expanded && styles.expandedThumbnail]}>
              <View style={styles.placeholderOrbit} />
              <View style={styles.placeholderMedallion}>
                <NativeIcon ios={place.practicalKind ? practicalKindIcons[place.practicalKind].ios : place.category === "eat" ? "fork.knife" : place.category === "fun" ? "sparkles" : "map"}
                  android={place.practicalKind ? practicalKindIcons[place.practicalKind].android : place.category === "eat" ? "restaurant" : place.category === "fun" ? "auto_awesome" : "map"} size={30} color={colors.primary} />
              </View>
            </View>}
            <View style={[styles.placeCopy, nativeTextBlock(direction)]}>
              <AppText style={styles.placeTitle}>
                {nativePlaceName(
                  citySlug,
                  place.slug,
                  place.content.name,
                  locale,
                )}
              </AppText>
              <PlaceBadges mustSee={place.mustSee} practicalKind={place.practicalKind} />
              <AppText variant="caption" style={styles.metadata}>
                {place.practicalKind ? "" : `${labels[place.category]} · `}{place.status === "renovation" ? exteriorOnlyLabel(locale) : `${place.durationMinutes} ${visitMinutes}`}
              </AppText>
              {season ? <AppText variant="caption">{seasonalLabel(locale, season)}</AppText> : null}
              {opening ? <AppText variant="caption">{opening}</AppText> : null}
              {place.content.shortDescription ? (
                <AppText
                  numberOfLines={expanded ? undefined : 3}
                  variant="metadata"
                  style={[styles.description, textStyle]}
                >
                  {place.content.shortDescription}
                </AppText>
              ) : null}
            </View>
          </PressableSurface>
        </Link>
        <View style={[styles.membership, nativeRowStyle(direction), expanded && styles.expandedActions]}>
          <PressableSurface accessibilityRole="button" accessibilityLabel={`${translate(locale, saved ? "common.saved" : "common.save")}: ${name}`}
            accessibilityState={{ selected: saved, disabled: saveDisabled }} disabled={saveDisabled} onPress={onSave} style={styles.save}>
            <NativeIcon ios={saved ? "heart.fill" : "heart"} android={saved ? "favorite" : "favorite_border"} color={colors.primary} size={19} />
            <AppText style={styles.saveLabel}>{translate(locale, saved ? "common.saved" : "common.save")}</AppText>
          </PressableSurface>
          <WalkMembershipControl unavailable={place.status === "renovation"} seasonal={season ? { place, timezone } : undefined} citySlug={citySlug} placeSlug={place.slug} dense inline discoveryCard={expanded ? "expanded" : "compact"} onFeedback={(message, showCustomize) => { setFeedback(message); setCustomize(showCustomize); }} />
        </View>
      <PlacePhotoCredit credit={photo?.credit} creditId={photo?.creditId} illustration={photo?.illustration} attribution={photo?.attribution} />
      {feedback ? <AppText accessibilityLiveRegion="polite" style={styles.feedback}>{feedback}</AppText> : null}
      {customize ? <Link href={{ pathname: "/city/[citySlug]/walk", params: { citySlug } }} asChild><PrimaryButton label={walkCopy(locale).customize} tone="secondary" /></Link> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fullMap: { flex: 1, backgroundColor: "#EAF0F7" },
  mapTop: { position: "absolute", top: 8, left: 12, right: 12, gap: 8 },
  mapSearch: { minHeight: 56, alignItems: "center", gap: 8, paddingStart: 16, paddingEnd: 6, borderRadius: 28, backgroundColor: colors.surface, boxShadow: "0px 4px 16px rgba(9,35,77,0.16)" },
  mapSearchTap: { flex: 1, minWidth: 0, minHeight: 44, alignItems: "center", gap: 10 },
  mapSearchText: { flex: 1, minWidth: 0, color: colors.text, fontWeight: "600" },
  filterChip: { minHeight: 44, justifyContent: "center", paddingHorizontal: 16, borderRadius: 22, backgroundColor: colors.primarySoft },
  filterChipText: { color: colors.primary, fontWeight: "700" },
  mapPills: { alignItems: "flex-start" },
  mapFilters: { padding: 10, borderRadius: 22, backgroundColor: colors.surface, boxShadow: "0px 4px 16px rgba(9,35,77,0.16)" },
  nearFloat: { position: "absolute", left: 12, right: 12, bottom: 8, gap: 6, padding: 14, borderRadius: 24, backgroundColor: colors.surface, boxShadow: "0px 6px 20px rgba(9,35,77,0.18)" },
  nearHead: { alignItems: "center", justifyContent: "space-between", gap: 8 },
  nearTitle: { color: "#09234D", fontFamily: Platform.OS === "ios" ? "Georgia" : "serif", fontSize: 22, lineHeight: 28, fontWeight: "700" },
  nearSeeAll: { minHeight: 44, justifyContent: "center", paddingHorizontal: 6 },
  nearThumb: { width: 56, height: 56, borderRadius: 14 },
  nearThumbEmpty: { backgroundColor: colors.primarySoft },
  nearText: { flex: 1, minWidth: 0, gap: 2 },
  content: { paddingTop: 4, gap: 16 },
  header: { gap: 10 },
  intro: { padding: 14, gap: 10, borderRadius: 22, backgroundColor: colors.text },
  title: { color: colors.surface, fontFamily: Platform.OS === "ios" ? "Georgia" : "serif", fontSize: 28, lineHeight: 34, fontWeight: "700", letterSpacing: -0.5 },
  muted: { color: colors.textMuted },
  search: { minHeight: 52, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: colors.surface, borderRadius: 26 },
  searchLabel: { flex: 1, color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  resultControls: { alignItems: "center", justifyContent: "space-between", gap: 8 },
  viewSwitch: { minWidth: 176 },
  stacked: { flexDirection: "column", alignItems: "stretch" },
  nearCard: { ...shadows.card, backgroundColor: colors.surface, borderRadius: 22, padding: 14, gap: 6 },
  nearRow: { minHeight: 44, alignItems: "center", justifyContent: "space-between", gap: 8 },
  nearName: { flex: 1, minWidth: 0, color: colors.text, fontFamily: Platform.OS === "ios" ? "Georgia" : "serif", fontSize: 20, lineHeight: 25, fontWeight: "700" },
  nearAll: { minHeight: 44, alignSelf: "flex-start", justifyContent: "center", paddingHorizontal: 14, borderRadius: 22, backgroundColor: colors.primarySoft },
  nearAllText: { color: colors.primary },
  placeShell: { ...shadows.card, backgroundColor: colors.surface, borderRadius: 22, padding: 12, gap: 10 },
  placeLink: { minWidth: 0, minHeight: 128, flexDirection: "row", alignItems: "center", gap: 14 },
  thumbnail: { width: 100, height: 132, flexShrink: 0, borderRadius: 15, backgroundColor: colors.primarySoft, overflow: "hidden" },
  expandedThumbnail: { width: "100%", height: 150 },
  placeholder: { alignItems: "center", justifyContent: "center", backgroundColor: "#EAF3F7" },
  placeholderOrbit: { position: "absolute", width: 170, height: 100, borderWidth: 1, borderColor: "#D0E3EB", borderRadius: 60, transform: [{ rotate: "-40deg" }] },
  placeholderMedallion: { width: 64, height: 64, borderRadius: 32, backgroundColor: "#FBFDFF", alignItems: "center", justifyContent: "center" },
  placeCopy: { flex: 1, minWidth: 0, gap: 6 },
  placeTitle: { color: colors.text, fontFamily: Platform.OS === "ios" ? "Georgia" : "serif", fontSize: 21, lineHeight: 26, fontWeight: "700", letterSpacing: -0.3 },
  metadata: { color: colors.primary, fontSize: 11, lineHeight: 16, fontWeight: "600" },
  description: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  membership: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" },
  expandedActions: { flexDirection: "column", alignItems: "stretch" },
  save: { minWidth: 78, minHeight: 44, paddingHorizontal: 8, flexDirection: "row", gap: 6, justifyContent: "center", alignItems: "center" },
  saveLabel: { color: colors.primary, fontSize: 13, lineHeight: 19, fontWeight: "600", flexShrink: 1 },
  feedback: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
});
