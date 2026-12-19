import type { ImageSourcePropType } from "react-native";
import type { NativeLocale } from "./api/contracts";
import LubeckerAltstadtCard from "../../assets/images/lubeck-places/lubecker-altstadt-card.webp";
import LubeckerAltstadtDetail from "../../assets/images/lubeck-places/lubecker-altstadt-detail.webp";
import MarienkircheCard from "../../assets/images/lubeck-places/marienkirche-card.webp";
import MarienkircheDetail from "../../assets/images/lubeck-places/marienkirche-detail.webp";
import EuropaeischesHansemuseumCard from "../../assets/images/lubeck-places/europaeisches-hansemuseum-card.webp";
import EuropaeischesHansemuseumDetail from "../../assets/images/lubeck-places/europaeisches-hansemuseum-detail.webp";
import StPetriZuLuebeckCard from "../../assets/images/lubeck-places/st-petri-zu-luebeck-card.webp";
import StPetriZuLuebeckDetail from "../../assets/images/lubeck-places/st-petri-zu-luebeck-detail.webp";
import RathausCard from "../../assets/images/lubeck-places/rathaus-card.webp";
import RathausDetail from "../../assets/images/lubeck-places/rathaus-detail.webp";
import WillyBrandtHausCard from "../../assets/images/lubeck-places/willy-brandt-haus-card.webp";
import WillyBrandtHausDetail from "../../assets/images/lubeck-places/willy-brandt-haus-detail.webp";
import AnDerObertraveCard from "../../assets/images/lubeck-places/an-der-obertrave-card.webp";
import AnDerObertraveDetail from "../../assets/images/lubeck-places/an-der-obertrave-detail.webp";
import SalzspeicherCard from "../../assets/images/lubeck-places/salzspeicher-card.webp";
import SalzspeicherDetail from "../../assets/images/lubeck-places/salzspeicher-detail.webp";
import FuechtingshofCard from "../../assets/images/lubeck-places/fuechtingshof-card.webp";
import FuechtingshofDetail from "../../assets/images/lubeck-places/fuechtingshof-detail.webp";
import MalerwinkelCard from "../../assets/images/lubeck-places/malerwinkel-card.webp";
import MalerwinkelDetail from "../../assets/images/lubeck-places/malerwinkel-detail.webp";
import BuddenbrookhausCard from "../../assets/images/lubeck-places/buddenbrookhaus-card.webp";
import BuddenbrookhausDetail from "../../assets/images/lubeck-places/buddenbrookhaus-detail.webp";
import CafeNiedereggerCard from "../../assets/images/lubeck-places/cafe-niederegger-card.webp";
import CafeNiedereggerDetail from "../../assets/images/lubeck-places/cafe-niederegger-detail.webp";
import SchiffergesellschaftCard from "../../assets/images/lubeck-places/schiffergesellschaft-card.webp";
import SchiffergesellschaftDetail from "../../assets/images/lubeck-places/schiffergesellschaft-detail.webp";

import HeiligenGeistHospitalCard from "../../assets/images/lubeck-places/heiligen-geist-hospital-card.webp";
import HeiligenGeistHospitalDetail from "../../assets/images/lubeck-places/heiligen-geist-hospital-detail.webp";

import LuebeckerDomCard from "../../assets/images/lubeck-places/luebecker-dom-card.webp";
import LuebeckerDomDetail from "../../assets/images/lubeck-places/luebecker-dom-detail.webp";

import BuergergaertenCard from "../../assets/images/lubeck-places/buergergaerten-card.webp";
import BuergergaertenDetail from "../../assets/images/lubeck-places/buergergaerten-detail.webp";

import DunkelgruenerGangCard from "../../assets/images/lubeck-places/dunkelgruener-gang-card.webp";
import DunkelgruenerGangDetail from "../../assets/images/lubeck-places/dunkelgruener-gang-detail.webp";

import KalandsgangCard from "../../assets/images/lubeck-places/kalandsgang-card.webp";
import KalandsgangDetail from "../../assets/images/lubeck-places/kalandsgang-detail.webp";

import FangfrischCard from "../../assets/images/lubeck-places/fangfrisch-card.webp";
import FangfrischDetail from "../../assets/images/lubeck-places/fangfrisch-detail.webp";

import RestaurantVaiCard from "../../assets/images/lubeck-places/restaurant-vai-card.webp";
import RestaurantVaiDetail from "../../assets/images/lubeck-places/restaurant-vai-detail.webp";

import BraubergerZuLuebeckCard from "../../assets/images/lubeck-places/brauberger-zu-luebeck-card.webp";
import BraubergerZuLuebeckDetail from "../../assets/images/lubeck-places/brauberger-zu-luebeck-detail.webp";

import ZaubertheaterLuebeckCard from "../../assets/images/lubeck-places/zaubertheater-luebeck-card.webp";
import ZaubertheaterLuebeckDetail from "../../assets/images/lubeck-places/zaubertheater-luebeck-detail.webp";

import FinalEscapeLuebeckCard from "../../assets/images/lubeck-places/final-escape-luebeck-card.webp";
import FinalEscapeLuebeckDetail from "../../assets/images/lubeck-places/final-escape-luebeck-detail.webp";

import KolkCard from "../../assets/images/lubeck-places/kolk-17-card.webp";
import KolkDetail from "../../assets/images/lubeck-places/kolk-17-detail.webp";

type PlaceArtwork = Readonly<{
  card: ImageSourcePropType;
  detail: ImageSourcePropType;
  contentPosition?: "top";
  creditId?: string;
  illustration?: true;
}>;

const artwork: Readonly<Record<string, PlaceArtwork>> = Object.assign(Object.create(null), {
  "lubecker-altstadt": { card: LubeckerAltstadtCard, detail: LubeckerAltstadtDetail, creditId: "lubeck-lubecker-altstadt" },
  "marienkirche": { card: MarienkircheCard, detail: MarienkircheDetail, creditId: "lubeck-marienkirche" },
  "europaeisches-hansemuseum": { card: EuropaeischesHansemuseumCard, detail: EuropaeischesHansemuseumDetail, creditId: "lubeck-europaeisches-hansemuseum" },
  "st-petri-zu-luebeck": { card: StPetriZuLuebeckCard, detail: StPetriZuLuebeckDetail, creditId: "lubeck-st-petri-zu-luebeck" },
  "rathaus": { card: RathausCard, detail: RathausDetail, creditId: "lubeck-rathaus" },
  "willy-brandt-haus": { card: WillyBrandtHausCard, detail: WillyBrandtHausDetail, creditId: "lubeck-willy-brandt-haus" },
  "an-der-obertrave": { card: AnDerObertraveCard, detail: AnDerObertraveDetail, creditId: "lubeck-an-der-obertrave" },
  "salzspeicher": { card: SalzspeicherCard, detail: SalzspeicherDetail, creditId: "lubeck-salzspeicher" },
  "fuechtingshof": { card: FuechtingshofCard, detail: FuechtingshofDetail, creditId: "lubeck-fuechtingshof" },
  "malerwinkel": { card: MalerwinkelCard, detail: MalerwinkelDetail, creditId: "lubeck-malerwinkel" },
  "buddenbrookhaus": { card: BuddenbrookhausCard, detail: BuddenbrookhausDetail, creditId: "lubeck-buddenbrookhaus" },
  "cafe-niederegger": { card: CafeNiedereggerCard, detail: CafeNiedereggerDetail, creditId: "lubeck-cafe-niederegger" },
  "schiffergesellschaft": { card: SchiffergesellschaftCard, detail: SchiffergesellschaftDetail, creditId: "lubeck-schiffergesellschaft" },
  "heiligen-geist-hospital": { card: HeiligenGeistHospitalCard, detail: HeiligenGeistHospitalDetail, creditId: "lubeck-heiligen-geist-hospital" },
  "luebecker-dom": { card: LuebeckerDomCard, detail: LuebeckerDomDetail, contentPosition: "top", creditId: "lubeck-luebecker-dom" },
  "buergergaerten": { card: BuergergaertenCard, detail: BuergergaertenDetail, creditId: "lubeck-buergergaerten" },
  "dunkelgruener-gang": { card: DunkelgruenerGangCard, detail: DunkelgruenerGangDetail, creditId: "lubeck-dunkelgruener-gang" },
  "kalandsgang": { card: KalandsgangCard, detail: KalandsgangDetail, creditId: "lubeck-kalandsgang" },
  "fangfrisch": { card: FangfrischCard, detail: FangfrischDetail, illustration: true },
  "restaurant-vai": { card: RestaurantVaiCard, detail: RestaurantVaiDetail, illustration: true },
  "brauberger-zu-luebeck": { card: BraubergerZuLuebeckCard, detail: BraubergerZuLuebeckDetail, illustration: true },
  "zaubertheater-luebeck": { card: ZaubertheaterLuebeckCard, detail: ZaubertheaterLuebeckDetail, illustration: true },
  "final-escape-luebeck": { card: FinalEscapeLuebeckCard, detail: FinalEscapeLuebeckDetail, illustration: true },
  "kolk-17": { card: KolkCard, detail: KolkDetail, illustration: true },
});

export function approvedLubeckPlaceArtwork(citySlug: string, placeSlug: string) {
  return citySlug === "lubeck" ? artwork[placeSlug] : undefined;
}

const illustrationLabels: Record<NativeLocale, string> = {
  en: "AI-generated illustration · not a venue photo",
  de: "KI-generierte Illustration · kein Foto des Orts",
  da: "AI-genereret illustration · ikke et foto af stedet",
  es: "Ilustración generada por IA · no es una foto del lugar",
  nl: "AI-gegenereerde illustratie · geen foto van de locatie",
  sv: "AI-genererad illustration · inget foto av platsen",
  ar: "رسم مولّد بالذكاء الاصطناعي · ليس صورة للمكان",
};

export function placeIllustrationLabel(locale: NativeLocale) {
  return illustrationLabels[locale];
}

const modificationNotices: Record<NativeLocale, readonly [string, string]> = {
  en: ["Resized and converted to WebP. The image may be cropped to fit.", "Photo adaptations retain the same license."],
  de: ["Skaliert und in WebP umgewandelt. Das Bild kann für die Anzeige zugeschnitten werden.", "Bearbeitungen des Fotos behalten dieselbe Lizenz."],
  da: ["Skaleret og konverteret til WebP. Billedet kan beskæres, så det passer.", "Bearbejdede fotos bevarer samme licens."],
  es: ["Redimensionada y convertida a WebP. La imagen puede recortarse para ajustarla.", "Las adaptaciones de la foto conservan la misma licencia."],
  nl: ["Geschaald en omgezet naar WebP. De afbeelding kan worden bijgesneden om te passen.", "Bewerkingen van de foto behouden dezelfde licentie."],
  sv: ["Skalad och konverterad till WebP. Bilden kan beskäras för att passa.", "Bearbetningar av fotot behåller samma licens."],
  ar: ["تم تغيير حجم الصورة وتحويلها إلى WebP. قد تُقصّ الصورة لتناسب مساحة العرض.", "تخضع الصور المعدّلة للترخيص نفسه."],
};

export function placePhotoModificationNotice(locale: NativeLocale, license: string) {
  const [notice, shareAlike] = modificationNotices[locale];
  return license.startsWith("CC BY-SA") ? `${notice} ${shareAlike}` : notice;
}
