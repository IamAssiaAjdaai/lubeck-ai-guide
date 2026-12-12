import placePhotoManifest from "./lubeckPlacePhotoManifest.json";
import seasonalPhotoManifest from "./lubeckSeasonalPhotoManifest.json";
import { placePhotoModificationNotice } from "./lubeckPlaceArtwork";
import { welcomePhotos } from "./welcomeCopy";
import { translatedPhotoUsage } from "./photoCreditsCopy";
import type { NativeLocale } from "./api/contracts";

// Individually reviewed bundled images only. CMS attribution is never silently
// moved based on a recognizable license name or a photographer-name substring.
const details = {
  prague: {
    title: "Historic Prague Skyline with Tyn Church",
    creator: "Jean Paul Montanaro",
    assets: "welcome-prague.webp",
    en: "Welcome and Product Value Story. Resized and cropped from 1954 × 3474 to 1200 × 2600; converted to WebP; responsive cover framing.",
    de: "Willkommen und Produktvorstellung. Von 1954 × 3474 auf 1200 × 2600 skaliert und zugeschnitten; in WebP umgewandelt; responsiver Bildausschnitt.",
  },
  hamburg: {
    title: "Hamburg - Elbphilharmonie - 2016-2.jpg",
    creator: "Avda",
    assets: "home-hamburg.webp, welcome-hamburg.webp; /images/city-hamburg.webp",
    en: "Welcome, Product Value Story and city previews. Home/city preview: resized WebP derivative. Welcome: resized and portrait-cropped to 1200 × 2600. Responsive cover framing; derivatives retain CC BY-SA 3.0.",
    de: "Willkommen, Produktvorstellung und Städtevorschauen. Startseite/Städtevorschau: skalierte WebP-Fassung. Willkommen: skaliert und auf 1200 × 2600 im Hochformat zugeschnitten. Responsiver Bildausschnitt; Bearbeitungen behalten CC BY-SA 3.0 bei.",
  },
  duesseldorf: {
    title: "Rheinturm, Duesseldorf.jpg",
    creator: "Turmfalke",
    assets: "home-duesseldorf.webp, welcome-duesseldorf.webp; /images/city-duesseldorf.webp",
    en: "Welcome and city previews. Resized WebP derivatives; Welcome portrait crop: 1200 × 2600. Responsive cover framing. Originally published on Pixabay as CC0; source record links to that publication.",
    de: "Willkommen und Städtevorschauen. Skalierte WebP-Fassungen; Hochformat-Zuschnitt für Willkommen: 1200 × 2600. Responsiver Bildausschnitt. Ursprünglich auf Pixabay unter CC0 veröffentlicht; der Quellnachweis verlinkt diese Veröffentlichung.",
  },
  lubeck: {
    title: "Holstentor in Lübeck Frontseite.jpg",
    creator: "Christian Wolf (www.c-w-design.de)",
    assets: "introduction-holstentor.jpg, welcome-holstentor.webp",
    en: "Holstentor, Lübeck — Welcome, Product Value Story, city selection/entry, City Hub, suggested walks using this photo, Explore and Place Detail. Original introduction JPEG pixels unchanged; native display resizes/crops it. Welcome: 3840 × 3226 thumbnail resized and portrait-cropped to 1200 × 2600, converted to WebP. Photo derivatives retain CC BY-SA 3.0 DE.",
    de: "Holstentor, Lübeck — Willkommen, Produktvorstellung, Stadtauswahl/-einstieg, Stadtübersicht, Spaziergangsvorschläge mit diesem Foto, Entdecken und Ortsdetails. Pixel der ursprünglichen Introduction-JPEG unverändert; für die Anzeige skaliert/zugeschnitten. Willkommen: 3840 × 3226 auf 1200 × 2600 skaliert und im Hochformat zugeschnitten, in WebP umgewandelt. Fotobearbeitungen behalten CC BY-SA 3.0 DE bei.",
  },
} as const;

const existingPhotoCreditEntries = [
  ...welcomePhotos.map(photo => ({
    id: photo.id,
    source: photo.source,
    license: photo.license,
    licenseName: photo.licenseName,
    location: photo.city,
    ...details[photo.id],
  })),
  {
    id: "regensburg",
    location: "Regensburg",
    title: "Regensburg-steinerne-Bruecke.jpg",
    creator: "Sharhues",
    source: "https://commons.wikimedia.org/wiki/File:Regensburg-steinerne-Bruecke.jpg",
    license: "https://commons.wikimedia.org/wiki/File:Regensburg-steinerne-Bruecke.jpg#Licensing",
    licenseName: "Public domain (worldwide dedication)",
    assets: "home-regensburg.jpg",
    en: "Home and city selection. Original file retained; resized and cropped for display.",
    de: "Startseite und Stadtauswahl. Originaldatei unverändert; für die Anzeige skaliert und zugeschnitten.",
  } as const,
  {
    id: "heidelberg",
    location: "Heidelberg",
    title: "Old town of Heidelberg, Castle and Old Bridge 2.jpg",
    creator: "R. J. Mathar",
    source: "https://commons.wikimedia.org/wiki/File:Old_town_of_Heidelberg,_Castle_and_Old_Bridge_2.jpg",
    license: "https://creativecommons.org/licenses/by-sa/4.0/",
    licenseName: "CC BY-SA 4.0",
    assets: "home-heidelberg.jpg",
    en: "Home and city selection. Original file retained; resized and cropped for display. The photograph remains available under CC BY-SA 4.0.",
    de: "Startseite und Stadtauswahl. Originaldatei unverändert; für die Anzeige skaliert und zugeschnitten. Das Foto steht weiterhin unter CC BY-SA 4.0.",
  } as const,
  {
    id: "bremen",
    location: "Bremen",
    title: "Marketplace and Townhall, Bremen, Germany.jpg",
    creator: "Danny Busch",
    source: "https://commons.wikimedia.org/wiki/File:Marketplace_and_Townhall,_Bremen,_Germany.jpg",
    license: "https://creativecommons.org/publicdomain/zero/1.0/",
    licenseName: "CC0 1.0",
    assets: "home-bremen.jpg",
    en: "Home and city selection. Original file retained; resized and cropped for display.",
    de: "Startseite und Stadtauswahl. Originaldatei unverändert; für die Anzeige skaliert und zugeschnitten.",
  } as const,
  {
    id: "nuernberg",
    location: "Nürnberg",
    title: "Nuremberg, view from Sinwell Tower 2012.06.16",
    creator: "YuTrofimov",
    source: "https://commons.wikimedia.org/wiki/File:Nuremberg,_view_from_Sinwell_Tower_2012.06.16_-_panoramio.jpg",
    license: "https://creativecommons.org/licenses/by/3.0/",
    licenseName: "CC BY 3.0",
    assets: "home-nuernberg.jpg",
    en: "Home and city selection. Wikimedia thumbnail resized to 1280 × 588; responsive cropping in the app.",
    de: "Startseite und Stadtauswahl. Wikimedia-Vorschaubild auf 1280 × 588 skaliert; responsiver Bildausschnitt in der App.",
  } as const,
];

const bundledPlacePhotoCredits = placePhotoManifest.map(photo => ({
  ...photo,
  id: `lubeck-${photo.slug}`,
  en: placePhotoModificationNotice("en", photo.licenseName),
  de: placePhotoModificationNotice("de", photo.licenseName),
  assets: `${photo.slug}-card.webp, ${photo.slug}-detail.webp`,
}));

// Seasonal Lübeck photos are credited inline on their place, and also listed here
// so every bundled third-party photo appears on the photo-credits screen.
const seasonalCreditLocations: Record<keyof typeof seasonalPhotoManifest, string> = {
  "traditional-christmas-market": "Lübeck Christmas market, Markt",
  "historic-christmas-market": "Historic Christmas market, St. Marien",
  "maritime-christmas-market": "Maritime Christmas market, Koberg",
  hafengluehen: "Hafenglühen, Drehbrücke",
  maerchenwald: "Märchenwald, Lübeck",
};

const bundledSeasonalPhotoCredits = (Object.entries(seasonalPhotoManifest) as [keyof typeof seasonalPhotoManifest, (typeof seasonalPhotoManifest)[keyof typeof seasonalPhotoManifest]][]).map(([slug, photo]) => ({
  id: `lubeck-seasonal-${slug}`,
  location: seasonalCreditLocations[slug],
  title: decodeURIComponent(photo.source.split("/File:")[1] ?? slug).replaceAll("_", " "),
  creator: photo.creator,
  source: photo.source,
  license: photo.licenseUrl,
  licenseName: photo.license,
  sha256: photo.sha256,
  en: placePhotoModificationNotice("en", photo.license),
  de: placePhotoModificationNotice("de", photo.license),
  assets: `lubeck-seasonal/${slug}.webp`,
}));

export const photoCreditEntries = [...existingPhotoCreditEntries, ...bundledPlacePhotoCredits, ...bundledSeasonalPhotoCredits];

export { photoCreditsCopy } from "./photoCreditsCopy";

export function photoCreditUsage(entry: (typeof photoCreditEntries)[number], locale: NativeLocale) {
  if ("sha256" in entry) return placePhotoModificationNotice(locale, entry.licenseName);
  if (locale === "en" || locale === "de") return entry[locale];
  return translatedPhotoUsage[locale][entry.id];
}
