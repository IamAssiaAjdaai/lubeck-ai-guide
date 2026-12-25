import type { NativeLocale } from "./api/contracts";

export type HowItWorksCopy = Readonly<{
  title: string;
  steps: readonly [Step, Step, Step];
  next: string;
  done: string;
  skip: string;
  progress: string; // "{n}" of "{total}"
}>;
type Step = Readonly<{ title: string; body: string }>;

export const howItWorksCopy: Record<NativeLocale, HowItWorksCopy> = {
  en: {
    title: "How CITYWALK works",
    steps: [
      { title: "Pick a walk", body: "Choose a suggested walk or plan your own. It leads you from place to place." },
      { title: "Find places near you", body: "Open the map or tap Near me to see what is around you. Sharing your location is optional." },
      { title: "Ask the guide", body: "Ask CITYWALK about a place and get answers from verified sources. Save places you like." },
    ],
    next: "Next", done: "Start exploring", skip: "Skip", progress: "Step {n} of {total}",
  },
  de: {
    title: "So funktioniert CITYWALK",
    steps: [
      { title: "Such dir einen Spaziergang aus", body: "Wähle einen vorgeschlagenen Spaziergang oder plane deinen eigenen. Er führt dich von Ort zu Ort." },
      { title: "Finde Orte in deiner Nähe", body: "Öffne die Karte oder tippe auf In meiner Nähe. Das Teilen deines Standorts ist freiwillig." },
      { title: "Frag den Guide", body: "Frag CITYWALK zu einem Ort und erhalte Antworten aus geprüften Quellen. Speichere Orte, die dir gefallen." },
    ],
    next: "Weiter", done: "Los geht’s", skip: "Überspringen", progress: "Schritt {n} von {total}",
  },
  es: {
    title: "Cómo funciona CITYWALK",
    steps: [
      { title: "Elige un paseo", body: "Elige un paseo sugerido o planea el tuyo. Te lleva de un lugar a otro." },
      { title: "Encuentra lugares cerca", body: "Abre el mapa o toca Cerca de mí para ver lo que tienes alrededor. Compartir tu ubicación es opcional." },
      { title: "Pregunta a la guía", body: "Pregunta a CITYWALK sobre un lugar y recibe respuestas de fuentes verificadas. Guarda los lugares que te gusten." },
    ],
    next: "Siguiente", done: "Empezar a explorar", skip: "Omitir", progress: "Paso {n} de {total}",
  },
  nl: {
    title: "Zo werkt CITYWALK",
    steps: [
      { title: "Kies een wandeling", body: "Kies een voorgestelde wandeling of plan je eigen. Die leidt je van plek naar plek." },
      { title: "Vind plekken in de buurt", body: "Open de kaart of tik op In mijn buurt om te zien wat er rondom je is. Je locatie delen is optioneel." },
      { title: "Vraag het aan de gids", body: "Vraag CITYWALK naar een plek en krijg antwoorden uit gecontroleerde bronnen. Bewaar plekken die je leuk vindt." },
    ],
    next: "Volgende", done: "Begin met ontdekken", skip: "Overslaan", progress: "Stap {n} van {total}",
  },
  da: {
    title: "Sådan virker CITYWALK",
    steps: [
      { title: "Vælg en gåtur", body: "Vælg en foreslået gåtur eller planlæg din egen. Den fører dig fra sted til sted." },
      { title: "Find steder i nærheden", body: "Åbn kortet eller tryk på I nærheden for at se, hvad der er omkring dig. Det er valgfrit at dele din placering." },
      { title: "Spørg guiden", body: "Spørg CITYWALK om et sted og få svar fra verificerede kilder. Gem steder, du kan lide." },
    ],
    next: "Næste", done: "Begynd at udforske", skip: "Spring over", progress: "Trin {n} af {total}",
  },
  sv: {
    title: "Så fungerar CITYWALK",
    steps: [
      { title: "Välj en promenad", body: "Välj en föreslagen promenad eller planera din egen. Den leder dig från plats till plats." },
      { title: "Hitta platser nära dig", body: "Öppna kartan eller tryck på Nära mig för att se vad som finns runt dig. Det är valfritt att dela din plats." },
      { title: "Fråga guiden", body: "Fråga CITYWALK om en plats och få svar från verifierade källor. Spara platser du gillar." },
    ],
    next: "Nästa", done: "Börja utforska", skip: "Hoppa över", progress: "Steg {n} av {total}",
  },
  ar: {
    title: "كيف يعمل CITYWALK",
    steps: [
      { title: "اختر جولة", body: "اختر جولة مقترحة أو خطّط لجولتك الخاصة. ستقودك من مكان إلى آخر." },
      { title: "اعثر على أماكن قريبة", body: "افتح الخريطة أو اضغط على «بالقرب مني» لترى ما حولك. مشاركة موقعك اختيارية." },
      { title: "اسأل الدليل", body: "اسأل CITYWALK عن مكان واحصل على إجابات من مصادر موثّقة. احفظ الأماكن التي تعجبك." },
    ],
    next: "التالي", done: "ابدأ الاستكشاف", skip: "تخطّي", progress: "الخطوة {n} من {total}",
  },
};
