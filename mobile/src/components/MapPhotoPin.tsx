import { Image } from "expo-image";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors } from "../design/tokens";
import type { PublicPlaceCard } from "../lib/api/contracts";
import { citywalkApi } from "../lib/api/instance";
import { nativePlaceName } from "../lib/displayNames";
import { explorePhotography } from "../lib/explorePhotography";

/** A place on the browsing map: its photo in a round frame; opens the place. */
export function MapPhotoPin({ citySlug, place, index, locale, onOpen }: { citySlug: string; place: PublicPlaceCard; index: number; locale: Parameters<typeof nativePlaceName>[3]; onOpen(slug: string): void }) {
  const photo = explorePhotography(citySlug, place, "card", locale);
  const name = nativePlaceName(citySlug, place.slug, place.content.name, locale);
  const source = photo?.uri ? { uri: citywalkApi.resolveUrl(photo.uri) } : photo?.source;
  return <Pressable accessibilityRole="button" accessibilityLabel={name} onPress={() => onOpen(place.slug)} style={styles.pin}>
    {source ? <Image source={source} contentFit="cover" contentPosition={photo?.contentPosition} accessible={false} style={styles.image} />
      : <View style={[styles.image, styles.fallback]}><Text style={{ color: "white", fontSize: 12 }}>{index + 1}</Text></View>}
  </Pressable>;
}
const styles = StyleSheet.create({
  pin: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
  image: { width: 40, height: 40, borderRadius: 20, borderWidth: 3, borderColor: colors.surface, backgroundColor: colors.primarySoft, overflow: "hidden" },
  fallback: { alignItems: "center", justifyContent: "center", backgroundColor: colors.mapMarker },
});
