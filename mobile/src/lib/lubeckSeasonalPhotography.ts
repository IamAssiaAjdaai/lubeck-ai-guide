import fairytalePhoto from "../../assets/images/lubeck-seasonal/maerchenwald.webp";
import harborPhoto from "../../assets/images/lubeck-seasonal/hafengluehen.webp";
import maritimeMarketPhoto from "../../assets/images/lubeck-seasonal/maritime-christmas-market.webp";
import historicMarketPhoto from "../../assets/images/lubeck-seasonal/historic-christmas-market.webp";
import traditionalMarketPhoto from "../../assets/images/lubeck-seasonal/traditional-christmas-market.webp";
import type { ImageSourcePropType } from "react-native";
import manifest from "./lubeckSeasonalPhotoManifest.json";

const sources = {
  "traditional-christmas-market": traditionalMarketPhoto,
  "historic-christmas-market": historicMarketPhoto,
  "maritime-christmas-market": maritimeMarketPhoto,
  hafengluehen: harborPhoto,
  maerchenwald: fairytalePhoto,
} satisfies Record<keyof typeof manifest, ImageSourcePropType>;

const labels: Readonly<Record<string, readonly [string, string, string, string]>> = {
  en: ["Archive market photo", "Venue photo", "Archive photo of the setup", "Cropped and resized"],
  de: ["Archivfoto des Marktes", "Foto des Veranstaltungsorts", "Archivfoto vom Aufbau", "Beschnitten und verkleinert"],
  da: ["Arkivfoto af markedet", "Foto af stedet", "Arkivfoto fra opstillingen", "Beskåret og skaleret"],
  es: ["Foto de archivo del mercado", "Foto del lugar", "Foto de archivo del montaje", "Recortada y redimensionada"],
  nl: ["Archieffoto van de markt", "Foto van de locatie", "Archieffoto van de opbouw", "Bijgesneden en verkleind"],
  sv: ["Arkivfoto av marknaden", "Foto av platsen", "Arkivfoto från uppbyggnaden", "Beskuren och förminskad"],
  ar: ["صورة أرشيفية للسوق", "صورة لمكان الفعالية", "صورة أرشيفية للتجهيزات", "مقصوصة ومصغّرة الحجم"],
};

export function lubeckSeasonalPhoto(slug: string, locale: string) {
  if (!Object.hasOwn(sources, slug)) return;
  const key = slug as keyof typeof manifest;
  const photo = manifest[key];
  const [market, location, setup, edits] = labels[locale] ?? labels.en;
  const context = { market, location, setup }[photo.context as "market" | "location" | "setup"];
  return {
    source: sources[key],
    attribution: { text: `${context} (${photo.year}) · ${photo.creator} ${photo.source} · ${photo.license} ${photo.licenseUrl} · ${edits}` },
  };
}

const seasonalCollections: Readonly<Record<string, {
  cover: string; titles: Readonly<Record<string, string>>;
}>> = {
  lubeck: {
    cover: "traditional-christmas-market",
    titles: { de: "Weihnachten in Lübeck", en: "Christmas in Lübeck", da: "Jul i Lübeck",
      es: "Navidad en Lübeck", nl: "Kerst in Lübeck", sv: "Jul i Lübeck" },
  },
};

export function seasonalCollectionPresentation(citySlug: string, placeSlugs: readonly string[], locale: string) {
  const collection = seasonalCollections[citySlug];
  if (!collection || !placeSlugs.includes(collection.cover)) return;
  return { title: collection.titles[locale] ?? collection.titles.en, photo: lubeckSeasonalPhoto(collection.cover, locale) };
}
