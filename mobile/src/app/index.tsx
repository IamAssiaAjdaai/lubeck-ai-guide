import WelcomeScreen from "./welcome";
import { LocationFirst } from "../components/LocationFirst";
import { onboardingLifecycle } from "../lib/onboardingLifecycle";
import selectionGradient from "../../assets/images/selection-card-gradient.svg";
import { CityPhotoCredits } from "../components/CityPhotoCredits";
import selectionLubeck from "../../assets/images/introduction-holstentor.jpg";
import { citySelectionCopy } from "../lib/citySelectionCopy";
import { introductionCopy } from "../lib/introductionCopy";
import { welcomePhotos } from "../lib/welcomeCopy";
import { nativeTextStyle } from "../design/rtlPresentation";

import homeHamburg from "../../assets/images/home-hamburg.webp";
import homeDuesseldorf from "../../assets/images/home-duesseldorf.webp";
import homeRegensburg from "../../assets/images/home-regensburg.jpg";
import homeBremen from "../../assets/images/home-bremen.jpg";
import homeHeidelberg from "../../assets/images/home-heidelberg.jpg";
import homeNuernberg from "../../assets/images/home-nuernberg.jpg";
import homeAppMark from "../../assets/images/citywalk-mark.svg";
import { BRAND_MARK_SIZE } from "../design/brand";
import { photoCreditsCopy } from "../lib/photoCredits";

import homeCardGradient from "../../assets/images/home-card-gradient.svg";
import homeHeroSkyGradient from "../../assets/images/home-hero-sky-gradient.svg";
import { Image } from "expo-image";
import { LocaleSelector } from "../components/LocaleSelector";
import { nativeCityName } from "../lib/displayNames";
import { triggerCitywalkHaptic } from "../lib/haptics";
import { cityLaunches, getLaunchDescription, isCityLaunched } from "@citywalk/traveler-core/cityAvailability";
import { calculateDistanceMeters } from "@citywalk/traveler-core";
import { walkCopy } from "@citywalk/traveler-core/walkCopy";
import { Link, Redirect, router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Platform, ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from "react-native";
import { NativeContentImage } from "../components/NativeContentImage";
import { CitywalkLoading } from "../components/CitywalkLoading";
import { NativeIcon } from "../components/NativeIcon";
import {
  AppText,
  EmptyState,
  PressableSurface,
  PrimaryButton,
  Screen,
  SectionTitle,
} from "../components/ui";
import { CHROME_MAX_FONT_SCALE, motion, radius, spacing } from "../design/tokens";
import { prefetchPublicCity, usePublicCities } from "../hooks/usePublicContent";
import { selectImageUrl, selectPrimaryImageMedia } from "../lib/releasePhotography";
import { requestForegroundLocation } from "../lib/location";
import { expoForegroundLocationAdapter } from "../lib/location.expo";
import { useNativeLocale } from "../localization/LocaleProvider";

type HomeCity = {
  slug: string;
  name: string;
  available: boolean;
  unavailable?: boolean;
  image?: string;
  shortDescription?: string;
  attribution?: { text: string; href?: string; license?: string };
};

const editorialLabels: Record<string, { eyebrow: string; featured: string; more: string; seeAll: string; brandline: string }> = {
  en: { eyebrow: "EXPLORE CITIES", featured: "Featured cities", more: "More cities coming soon", seeAll: "See all", brandline: "EXPLORE. DISCOVER. FEEL." },
  de: { eyebrow: "STÄDTE ENTDECKEN", featured: "Entdecke Städte", more: "Bald verfügbar", seeAll: "Alle ansehen", brandline: "ENTDECKEN. ERLEBEN. GENIESSEN." },
  fr: { eyebrow: "EXPLOREZ LES VILLES", featured: "Villes à découvrir", more: "Bientôt disponibles", seeAll: "Tout voir", brandline: "EXPLOREZ. DÉCOUVREZ. RESSENTEZ." },
  es: { eyebrow: "EXPLORA CIUDADES", featured: "Ciudades destacadas", more: "Próximamente", seeAll: "Ver todas", brandline: "EXPLORA. DESCUBRE. SIENTE." },
  nl: { eyebrow: "ONTDEK STEDEN", featured: "Ontdek steden", more: "Binnenkort beschikbaar", seeAll: "Bekijk alles", brandline: "ONTDEK. BELEEF. GENIET." },
  da: { eyebrow: "UDFORSK BYER", featured: "Udvalgte byer", more: "Kommer snart", seeAll: "Se alle", brandline: "UDFORSK. OPDAG. OPLEV." },
  sv: { eyebrow: "UTFORSKA STÄDER", featured: "Utvalda städer", more: "Kommer snart", seeAll: "Visa alla", brandline: "UTFORSKA. UPPTÄCK. UPPLEV." },
  ar: { eyebrow: "اكتشف المدن", featured: "مدن تستحق الاكتشاف", more: "مدن قادمة قريباً", seeAll: "عرض الكل", brandline: "اكتشف. استمتع. عش التجربة." },
};

function bundledCityImage(slug: string) {
  switch (slug) {
    case "lubeck": return selectionLubeck;
    case "hamburg": return homeHamburg;
    case "duesseldorf": return homeDuesseldorf;
    case "regensburg": return homeRegensburg;
    case "bremen": return homeBremen;
    case "heidelberg": return homeHeidelberg;
    case "nuernberg": return homeNuernberg;
    default: return undefined;
  }
}

// Compact, localized decks keep photo captions readable on smaller devices.
const featuredDeck: Record<string, Record<string, string>> = {
  en: { lubeck: "HANSEATIC · HISTORIC · COASTAL", hamburg: "HARBOR · CULTURE · MODERN" },
  de: { lubeck: "HANSESTADT · GESCHICHTE · MEER", hamburg: "HAFEN · KULTUR · MODERN" },
  fr: { lubeck: "HANSÉATIQUE · HISTOIRE · MER", hamburg: "PORT · CULTURE · MODERNE" },
  es: { lubeck: "HANSEÁTICA · HISTORIA · MAR", hamburg: "PUERTO · CULTURA · MODERNA" },
  nl: { lubeck: "HANZE · HISTORIE · KUST", hamburg: "HAVEN · CULTUUR · MODERN" },
  da: { lubeck: "HANSEBY · HISTORIE · KYST", hamburg: "HAVN · KULTUR · MODERNE" },
  sv: { lubeck: "HANSA · HISTORIA · KUST", hamburg: "HAMN · KULTUR · MODERNT" },
  ar: { lubeck: "تاريخ · ثقافة · بحر", hamburg: "ميناء · ثقافة · حداثة" },
};

function HomeCityCard({
  city,
  locale,
  size,
  availableLabel,
  comingSoonLabel,
  unavailableLabel,
  exploreLabel,
  exploreDestination = false,
}: {
  city: HomeCity;
  locale: ReturnType<typeof useNativeLocale>["locale"];
  size: "featured" | "small" | "selection";
  availableLabel: string;
  comingSoonLabel: string;
  unavailableLabel: string;
  exploreLabel: string;
  exploreDestination?: boolean;
}) {
  const { fontScale } = useWindowDimensions();
  const selection = size === "selection";
  const isFeatured = size !== "small";
  const cityName = nativeCityName(city.slug, city.name, locale);
  const shortDeck = featuredDeck[locale]?.[city.slug] ?? city.shortDescription;
  const localImage = selection && city.slug === "lubeck" ? selectionLubeck : bundledCityImage(city.slug);
  const selectionCredit = welcomePhotos.find(photo => photo.id === city.slug);

  const card = (
    <View style={[styles.destinationCard, isFeatured ? styles.featuredCard : styles.smallCard, selection && styles.selectionCard, selection && fontScale > 1.3 && styles.selectionFlexibleCard]}>
      <NativeContentImage
        source={localImage}

        contentFit="cover"
        cachePolicy="memory-disk"
        transition={motion.component}
        accessibilityLabel={cityName}
        style={styles.destinationImage}
      />
      <View pointerEvents="none" style={[styles.imageTint, selection && !city.available && styles.selectionUnavailableTint]} />
      <View pointerEvents="none" style={[styles.imageGradientContainer, selection && styles.selectionGradient]}>
        <Image source={selection ? selectionGradient : homeCardGradient} style={styles.imageGradient} contentFit="fill" accessible={false} />
      </View>
      {isFeatured ? (
        <View style={[styles.statusPill, selection && styles.selectionStatus, selection && !city.available && styles.selectionComingStatus]}>
          {selection && !city.available ? <NativeIcon ios="lock.fill" android="lock" color="#FFFFFF" size={13} /> : <View style={[styles.pillDot, !city.available && styles.pillDotMuted]} />}
          <AppText variant="metadata" style={[styles.pillText, selection && !city.available && styles.selectionComingText]}>
            {city.unavailable ? unavailableLabel : city.available ? availableLabel : comingSoonLabel}
          </AppText>
        </View>
      ) : null}
      <View style={[isFeatured ? styles.featuredCopy : styles.smallCopy, isFeatured && city.available && styles.featuredCopyWithArrow]}>
        <AppText
          variant={isFeatured ? "heading" : "label"}
          numberOfLines={selection ? undefined : isFeatured ? 2 : 1}
        style={[
          styles.destinationName,
          isFeatured && styles.featuredName,
          isFeatured && city.slug === "regensburg" && {
            fontSize: 18,
            lineHeight: 23,
          },
          selection && styles.selectionName,
          fontScale > 2.5 && styles.selectionAccessibleName,
        ]}
        >
          {cityName}
        </AppText>
        {isFeatured && shortDeck ? (
          <AppText variant="caption" style={[styles.destinationDescription, selection && styles.selectionDescription]}>
            {shortDeck}
          </AppText>
        ) : !isFeatured ? (
          <AppText variant="metadata" style={styles.destinationDescription}>{city.unavailable ? unavailableLabel : comingSoonLabel}</AppText>
        ) : null}
      </View>
      {city.available && isFeatured ? (
        <View pointerEvents="none" style={styles.cardArrow}>
          <NativeIcon ios="arrow.right" android="arrow_forward" size={20} color="#FFFFFF" />
        </View>
      ) : null}
    </View>
  );

  return (
    <View style={selection ? styles.selectionItem : isFeatured ? styles.featuredItem : styles.smallItem}>
      {city.available ? (
        <Link href={{ pathname: exploreDestination ? "/city/[citySlug]/explore" : "/city/[citySlug]", params: { citySlug: city.slug } }} asChild>
          <PressableSurface
            accessibilityRole="link"
            accessibilityLabel={String(exploreLabel) + ": " + cityName}
            onPress={() => { void triggerCitywalkHaptic("medium"); void onboardingLifecycle.setCity(city.slug); }}
            onPressIn={() => void prefetchPublicCity(city.slug, locale).catch(() => undefined)}
          >
            {card}
          </PressableSurface>
        </Link>
      ) : selection ? <View accessible accessibilityLabel={`${cityName}, ${city.unavailable ? unavailableLabel : comingSoonLabel}`} accessibilityState={{ disabled: true }}>{card}</View> : card}
      {selection && localImage && selectionCredit ? <CityPhotoCredits cityName={cityName} photo={selectionCredit} /> : null}
    </View>
  );
}

export default function LaunchScreen() {
  const [entered, setEntered] = useState<boolean>();
  const [homeCity, setHomeCity] = useState<string | null>();
  const [pickCity, setPickCity] = useState(false);
  const { section } = useLocalSearchParams<{ section?: string }>();
  const enteredThisSession = useSyncExternalStore(onboardingLifecycle.subscribe, onboardingLifecycle.getEntered, onboardingLifecycle.getEntered);
  useFocusEffect(useCallback(() => {
    let mounted = true;
    void onboardingLifecycle.hasEntered().then(value => {
      if (mounted) setEntered(value);
    });
    void onboardingLifecycle.getCity().then(value => { if (mounted) setHomeCity(value); });
    return () => { mounted = false; };
  }, []));
  if (!(enteredThisSession || entered)) return entered === undefined ? null : <WelcomeScreen />;
  if (section === "cities" || pickCity) return <HomeScreen />;
  if (homeCity === undefined) return null;
  // Entdecken is the traveler's own city; the city list stays one tap away.
  if (homeCity && isCityLaunched(homeCity)) return <Redirect href={{ pathname: "/city/[citySlug]", params: { citySlug: homeCity } }} />;
  return <LocationFirst onChooseCity={() => setPickCity(true)} />;
}

export function HomeScreen() {
  const { fontScale } = useWindowDimensions();
  const { locale, direction, messages } = useNativeLocale();
  const t = walkCopy(locale);
  const editorial = editorialLabels[locale] ?? editorialLabels.en;
  const cities = usePublicCities(locale);
  const { section, destination } = useLocalSearchParams<{ section?: string; destination?: string }>();
  const scroll = useRef<ScrollView>(null);
  useEffect(() => {
    if (section === "cities") scroll.current?.scrollTo({ y: 0, animated: true });
  }, [section]);
  const [query, setQuery] = useState("");
  const [location, setLocation] = useState<{ lat: number; lng: number }>();
  const [locating, setLocating] = useState(false);
  const [locationFeedback, setLocationHelp] = useState<"nearest" | "optional">();
  const locationHelp = locationFeedback ? (locationFeedback === "nearest" ? t.nearest : t.locationHelp) : "";

  async function locate() {
    setLocating(true);
    try {
      const result = await requestForegroundLocation(expoForegroundLocationAdapter);
      if (result.status === "available") {
        setLocation({ lat: result.location.latitude, lng: result.location.longitude });
        setLocationHelp("nearest");
      } else {
        setLocationHelp("optional");
      }
    } catch {
      setLocationHelp("optional");
    } finally {
      setLocating(false);
    }
  }

  const available: HomeCity[] =
    cities.status === "available"
      ? cities.data.cities
          .filter(city => (cityLaunches[city.slug]?.status ?? "available") === "available")
          .map(city => ({
            slug: city.slug,
            name: city.name,
            available: true,
            image: selectImageUrl(
              selectPrimaryImageMedia(city.media),
              cityLaunches[city.slug]?.heroImage,
              undefined,
              "card",
            ),
            shortDescription: city.shortDescription,
            attribution: selectPrimaryImageMedia(city.media)?.attribution,
          }))
      : [];
  const upcoming: HomeCity[] = Object.entries(cityLaunches)
    .filter(([, city]) => city.status === "coming_soon")
    .map(([slug, city]) => ({
      slug,
      name: city.name,
      available: false,
      image: city.heroImage,
      shortDescription: getLaunchDescription(slug, locale),
      attribution: city.credit,
    }));

  // Keep destination photography visible on Home during a connection error, but never
  // make a CMS-unverified city card navigable or claim its content is available.
  const offlineLubeck: HomeCity[] = cities.status === "error"
    ? [{ slug: "lubeck", name: cityLaunches.lubeck.name, available: false, unavailable: true }]
    : [];
  const choices = [...available, ...offlineLubeck, ...upcoming]
    .filter(city =>
      (city.name + " " + nativeCityName(city.slug, city.name, locale))
        .toLocaleLowerCase(locale)
        .includes(query.toLocaleLowerCase(locale)),
    )
    .sort((a, b) => {
      if (a.available !== b.available) return a.available ? -1 : 1;
      if (!location) return 0;
      return (calculateDistanceMeters(location, cityLaunches[a.slug]?.coordinates) ?? Infinity)
        - (calculateDistanceMeters(location, cityLaunches[b.slug]?.coordinates) ?? Infinity);
    });

  const featured = choices.slice(0, 2);
  const remaining = choices.slice(2);

  // A focused presentation of the same discovery state, handlers and availability gates.
  if (section === "cities") {
    const copy = citySelectionCopy[locale];
    return <Screen key={`selection-${fontScale}`} scrollViewRef={scroll} brand={false}>
      <View style={[styles.selectionHeader, { direction }]}>
        <PressableSurface accessibilityRole="button" accessibilityLabel={introductionCopy[locale].back} onPress={() => destination === "explore" && router.canGoBack() ? router.back() : router.dismissTo("/")} style={styles.selectionBack}>
          <NativeIcon ios={direction === "rtl" ? "chevron.right" : "chevron.left"} android={direction === "rtl" ? "chevron_right" : "chevron_left"} color="#09234D" size={22} />
        </PressableSurface>
        <LocaleSelector welcome />
      </View>
      <View style={styles.selectionIntro}>
        <AppText accessibilityRole="header" style={[styles.selectionTitle, fontScale > 1.5 && styles.selectionLargeTitle, fontScale > 2.5 && styles.selectionLargestTitle]}>{copy.title}</AppText>
        <AppText style={styles.selectionReassurance}>{copy.reassurance}</AppText>
      </View>
      <View style={[styles.selectionSearch, { direction }]}>
        <NativeIcon ios="magnifyingglass" android="search" color="#506984" size={20} />
        <TextInput accessibilityLabel={t.search} placeholder={t.search} placeholderTextColor="#506984" value={query} onChangeText={setQuery} autoCorrect={false} style={[styles.selectionInput, nativeTextStyle(direction)]} />
      </View>
      <PrimaryButton label={t.location} tone="secondary" busy={locating} onPress={() => void locate()} leadingIcon={<NativeIcon ios="location" android="near_me" color="#155CAF" size={18} />} />
      {locationHelp ? <AppText accessibilityLiveRegion="polite" style={styles.selectionReassurance}>{locationHelp}</AppText> : null}
      {cities.status === "loading" ? <CitywalkLoading compact label={editorial.featured} /> : null}
      {cities.status === "available" && !choices.length ? <EmptyState title={t.noCities} description={t.search} icon={<NativeIcon ios="magnifyingglass" android="search" />} /> : null}
      {cities.status === "error" ? <View style={styles.contentWarning}>
        <AppText variant="metadata" style={styles.warningText}>{messages.unavailable}</AppText>
        <PrimaryButton label={t.retry} tone="secondary" onPress={cities.retry} />
      </View> : null}
      <View style={styles.selectionList}>
        {choices.map(city => <HomeCityCard key={city.slug} city={city} locale={locale} size="selection" exploreDestination={destination === "explore"} availableLabel={t.availableNow} comingSoonLabel={t.comingSoon} unavailableLabel={messages.unavailable} exploreLabel={messages.exploreCity} />)}
      </View>
    </Screen>;
  }

  return (
    <Screen scrollViewRef={scroll} scrollDiagnostics="home" brand={false}>
      <View style={styles.homeHero}>
        {/* Unverified composite hidden; existing sky, scrim and layout retained. */}
        <View pointerEvents="none" style={styles.heroScrim} />
        <View pointerEvents="none" style={styles.heroSky}>
          <Image source={homeHeroSkyGradient} style={styles.heroSkyImage} contentFit="fill" accessible={false} />
        </View>
        <View style={[styles.heroHeader, { direction }]}>
          <View style={styles.brandLockup}>
            <Image
              source={homeAppMark}
              contentFit="contain"
              style={styles.brandMark}
              accessible={false}
            />
            <View style={styles.brandCopy}>
              <AppText numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE} style={styles.brandName}>CITYWALK</AppText>
              <AppText variant="caption" numberOfLines={1} maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE} style={styles.brandline}>
                {editorial.brandline}
              </AppText>
            </View>
          </View>
          <View style={styles.headerControls}>
            <LocaleSelector showLabel home />
            <Link href="/profile" asChild>
              <PressableSurface
                accessibilityRole="link"
                accessibilityLabel={t.profile}
                style={styles.profileControl}
              >
                <NativeIcon ios="person.crop.circle" android="person_outline" size={22} color="#0E2C44" />
              </PressableSurface>
            </Link>
          </View>
        </View>
        <View style={styles.heroCopy}>
          <AppText variant="metadata" style={styles.heroEyebrow}>{editorial.eyebrow}</AppText>
          <AppText accessibilityRole="header" variant="hero" style={[styles.heroTitle, direction === "rtl" && { textAlign: "right" }]}>
            {t.homeTitle}
          </AppText>
          <AppText style={styles.heroSubtitle}>{t.homeSubtitle}</AppText>
        </View>
        <View style={styles.heroActions}>
          <View style={[styles.search, { direction }]}>
            <NativeIcon ios="magnifyingglass" android="search" color="#14344D" size={22} />
            <TextInput
              accessibilityLabel={t.search}
              placeholder={t.search}
              placeholderTextColor="#8796A5"
              value={query}
              onChangeText={setQuery}
              style={[styles.searchInput, nativeTextStyle(direction)]}
            />
          </View>
          <PrimaryButton
            style={styles.locationButton}
            label={t.location}
            busy={locating}
            onPress={() => void locate()}
            leadingIcon={<NativeIcon ios="location.fill" android="near_me" color="#FFFFFF" size={20} />}
          />
        </View>
      </View>

      {locationHelp ? (
        <AppText accessibilityLiveRegion="polite">{locationHelp}</AppText>
      ) : null}

      <View style={styles.sectionRow}>
        <SectionTitle>{editorial.featured}</SectionTitle>
        {remaining.length > 0 ? (
          <PressableSurface
            accessibilityRole="button"
            accessibilityLabel={editorial.seeAll}
            onPress={() => scroll.current?.scrollToEnd({ animated: true })}
            style={styles.seeAll}
          >
            <AppText variant="metadata" style={styles.seeAllText}>{editorial.seeAll}</AppText>
            <NativeIcon ios={direction === "rtl" ? "chevron.left" : "chevron.right"} android={direction === "rtl" ? "chevron_left" : "chevron_right"} size={16} color="#0E2C44" />
          </PressableSurface>
        ) : null}
      </View>

      {cities.status === "loading" ? <CitywalkLoading variant="home" /> : null}

      {cities.status === "available" && !choices.length ? (
        <EmptyState
          title={t.noCities}
          description={t.search}
          icon={<NativeIcon ios="magnifyingglass" android="search" />}
        />
      ) : null}

      {featured.length > 0 ? (
        <View style={styles.featuredGrid}>
          {featured.map(city => (
            <HomeCityCard
              key={city.slug}
              city={city}
              locale={locale}
              size="featured"
              availableLabel={t.availableNow}
              comingSoonLabel={t.comingSoon}
              unavailableLabel={messages.unavailable}
              exploreLabel={messages.exploreCity}
            />
          ))}
        </View>
      ) : null}
      {cities.status === "error" ? (
        <View testID="home-cities-retry" style={styles.contentWarning}>
          <AppText variant="metadata" style={styles.warningText}>{messages.unavailable}</AppText>
          <PressableSurface accessibilityRole="button" accessibilityLabel={t.retry} onPress={cities.retry} style={styles.retryButton}>
            <NativeIcon ios="arrow.clockwise" android="refresh" color="#0E2C44" size={16} />
            <AppText variant="label" style={styles.retryLabel}>{t.retry}</AppText>
          </PressableSurface>
        </View>
      ) : null}
      {remaining.length > 0 ? (
        <>
          <SectionTitle>{editorial.more}</SectionTitle>
          <View style={styles.smallGrid}>
            {remaining.map(city => (
              <HomeCityCard
                key={city.slug}
                city={city}
                locale={locale}
                size="small"
                availableLabel={t.availableNow}
                comingSoonLabel={t.comingSoon}
                unavailableLabel={messages.unavailable}
                exploreLabel={messages.exploreCity}
              />
            ))}
          </View>
        </>
      ) : null}
      <Link href="/photo-credits" asChild>
        <PressableSurface accessibilityRole="link" accessibilityLabel={photoCreditsCopy(locale).title} style={styles.photoCreditsLink}>
          <AppText variant="metadata" style={styles.photoCreditsText}>{photoCreditsCopy(locale).title}</AppText>
          <NativeIcon ios="chevron.right" android="chevron_right" size={14} color="#64748B" />
        </PressableSurface>
      </Link>
    </Screen>
  );
}

const styles = StyleSheet.create({
  selectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginHorizontal: -4 },
  selectionBack: { minWidth: 48, minHeight: 48, alignItems: "center", justifyContent: "center" },
  selectionIntro: { gap: 12, paddingTop: 8, paddingBottom: 4 },
  selectionTitle: { fontFamily: Platform.OS === "ios" ? "Georgia" : "serif", fontSize: 36, lineHeight: 41, fontWeight: "700", letterSpacing: -0.9, color: "#09234D" },
  selectionLargeTitle: { fontSize: 28, lineHeight: 34 },
  selectionLargestTitle: { fontSize: 16, lineHeight: 22 },
  selectionAccessibleName: { fontSize: 20, lineHeight: 26 },
  selectionReassurance: { color: "#506984", fontSize: 15, lineHeight: 22 },
  selectionSearch: { minHeight: 52, borderWidth: 1, borderColor: "#DDE8F2", backgroundColor: "#F0F6FC", borderRadius: 14, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14 },
  selectionInput: { minHeight: 52, flex: 1, fontSize: 16, color: "#09234D" },
  selectionList: { gap: 18 },
  selectionItem: { width: "100%", position: "relative" },
  selectionCard: { width: "100%", height: 190, minHeight: 190, justifyContent: "space-between", borderRadius: 20, backgroundColor: "#09234D" },
  selectionFlexibleCard: { height: undefined, minHeight: 174 },
  selectionGradient: { height: "100%" },
  selectionUnavailableTint: { backgroundColor: "rgba(9,35,77,0.24)" },
  selectionComingStatus: { backgroundColor: "#09234D" },
  selectionComingText: { color: "#FFFFFF" },
  selectionStatus: { position: "relative", top: undefined, left: undefined, alignSelf: "flex-start", maxWidth: "72%", margin: 12, backgroundColor: "#FBFDFF" },
  selectionName: { fontFamily: Platform.OS === "ios" ? "Georgia" : "serif", fontSize: 28, lineHeight: 34 },
  selectionDescription: { fontSize: 12, lineHeight: 18 },
  homeHero: {
    minHeight: 418,
    marginHorizontal: -spacing.lg,
    marginTop: -14,
    marginBottom: spacing.sm,
    paddingTop: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    backgroundColor: "#8BB8D0",
    overflow: "hidden",
    justifyContent: "space-between",
  },
  heroImage: { ...StyleSheet.absoluteFill },
  heroScrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(5, 22, 32, 0.31)",
  },
  heroSky: { position: "absolute", top: 0, left: 0, right: 0, height: 140 },
  heroSkyImage: { width: "100%", height: "100%" },
  heroHeader: {
    minHeight: 60, flexDirection: "row", justifyContent: "space-between",
    alignItems: "center", gap: 6,
  },
  brandLockup: { flexDirection: "row", alignItems: "center", gap: 6, flex: 1, minWidth: 0 },
  brandMark: BRAND_MARK_SIZE,
  brandCopy: { flex: 1, minWidth: 0, gap: 1 },
  brandName: { color: "#0E2C44", fontSize: 17, fontWeight: "700", letterSpacing: 1.3 },
  brandline: { color: "#39536B", fontSize: 7, lineHeight: 10, fontWeight: "600", letterSpacing: 0.7 },
  headerControls: { flexDirection: "row", alignItems: "center", gap: 6 },
  profileControl: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(255,255,255,0.91)",
    justifyContent: "center", alignItems: "center",
  },
  heroCopy: { gap: 7, marginTop: 28, paddingBottom: spacing.sm },
  heroEyebrow: { color: "#F7FAFC", fontWeight: "700", letterSpacing: 2.8, fontSize: 12 },
  heroTitle: {
    color: "#FFFFFF",
    fontFamily: "Georgia",
    fontWeight: "500",
    fontSize: 30,
    lineHeight: 38,
    letterSpacing: -0.5,
    textShadowColor: "rgba(0,0,0,0.26)",
    textShadowRadius: 10,
    textShadowOffset: { width: 0, height: 2 },
  },
  heroSubtitle: { color: "#FFFFFF", fontSize: 16, lineHeight: 22, textShadowColor: "rgba(0,0,0,0.35)", textShadowRadius: 4 },
  heroActions: { gap: 10 },
  search: {
    minHeight: 56,
    backgroundColor: "#FFFFFF",
    borderRadius: radius.lg,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  searchInput: { minHeight: 56, flex: 1, color: "#0E2C44", fontSize: 16 },
  locationButton: { minHeight: 54, backgroundColor: "#007C96", borderRadius: radius.lg },
  sectionRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: spacing.sm },
  seeAll: { flexDirection: "row", gap: 4, alignItems: "center", justifyContent: "flex-end", minHeight: 44 },
  seeAllText: { color: "#0E2C44", fontWeight: "700" },
  featuredGrid: { flexDirection: "row", gap: spacing.sm, alignItems: "flex-start" },
  featuredItem: { flex: 1, minWidth: 0 },
  destinationCard: { backgroundColor: "#D5E2E9", overflow: "hidden", borderRadius: radius.lg },
  featuredCard: { minHeight: 236, justifyContent: "flex-end" },
  smallCard: { height: 180, justifyContent: "flex-end" },
  destinationImage: { ...StyleSheet.absoluteFill },
  imageTint: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(0, 25, 37, 0.08)" },
  imageGradientContainer: { position: "absolute", left: 0, bottom: 0, right: 0, height: "64%" },
  imageGradient: { height: "100%", width: "100%" },
  statusPill: {
    position: "absolute", top: 12, left: 12, maxWidth: "90%",
    backgroundColor: "rgba(255, 255, 255, 0.91)", borderRadius: radius.pill,
    paddingHorizontal: 10, paddingVertical: 5,
    flexDirection: "row", alignItems: "center", gap: 5,
  },
  pillDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#238D5A" },
  pillDotMuted: { backgroundColor: "#66778B" },
  pillText: { color: "#154861", fontSize: 12, lineHeight: 16, flexShrink: 1 },
  featuredCopy: { paddingHorizontal: 13, paddingTop: 14, paddingBottom: 18, gap: 7 },
  featuredCopyWithArrow: { paddingRight: 43 },
  smallCopy: { padding: 12, gap: 4 },
  destinationName: { color: "#FFFFFF", fontWeight: "700", textShadowColor: "rgba(0,0,0,0.4)", textShadowRadius: 4 },
  featuredName: { fontFamily: "Georgia", fontSize: 24, lineHeight: 29 },
  destinationDescription: { color: "#F8FAFB", fontSize: 10, lineHeight: 15, letterSpacing: 0.1 },
  cardArrow: {
    position: "absolute", bottom: 31, right: 10, width: 30, height: 30,
    alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.20)", borderRadius: 16,
  },
  smallGrid: { flexDirection: "row", flexWrap: "wrap", rowGap: spacing.sm },
  smallItem: { width: "50%", minWidth: 0, paddingHorizontal: spacing.sm / 2 },
  photoCreditsLink: { alignSelf: "flex-end", minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 4 },
  photoCreditsText: { color: "#64748B", fontSize: 12 },
  contentWarning: { minHeight: 48, borderRadius: 12, backgroundColor: "#F0F5F8", paddingHorizontal: 12, paddingVertical: 8, flexDirection: "row", alignItems: "center", gap: 8 },
  warningText: { color: "#4F6677", flex: 1 },
  retryButton: { flexDirection: "row", alignItems: "center", gap: 5, minHeight: 44, paddingHorizontal: 8 },
  retryLabel: { color: "#0E2C44" },
});
