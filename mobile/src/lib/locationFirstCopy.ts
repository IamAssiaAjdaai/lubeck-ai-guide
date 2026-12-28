import type { NativeLocale } from "./api/contracts";

export const locationFirstCopy: Record<NativeLocale, {
  title: string; subtitle: string; use: string; choose: string; locating: string;
  youAreIn: string; comingSoon: string; viewCity: string; otherCity: string; denied: string; guide: string; map: string; explore: string;
}> = {
  de: { title: "Wo bist du gerade?", subtitle: "Mit deinem Standort öffnen wir direkt deine Stadt.", use: "Standort verwenden", choose: "Stadt selbst wählen", locating: "Standort wird gesucht …",
    youAreIn: "Du bist in {city}", comingSoon: "{city} kommt bald", viewCity: "{city} ansehen", otherCity: "Andere Stadt wählen", denied: "Ohne Standort kannst du deine Stadt selbst wählen.", guide: "Guide", map: "Karte", explore: "Entdecken" },
  en: { title: "Where are you right now?", subtitle: "With your location we open your city straight away.", use: "Use my location", choose: "Choose a city myself", locating: "Finding your location …",
    youAreIn: "You are in {city}", comingSoon: "{city} is coming soon", viewCity: "View {city}", otherCity: "Choose another city", denied: "Without location you can choose your city yourself.", guide: "Guide", map: "Map", explore: "Explore" },
  es: { title: "¿Dónde estás ahora?", subtitle: "Con tu ubicación abrimos tu ciudad directamente.", use: "Usar mi ubicación", choose: "Elegir ciudad yo mismo", locating: "Buscando tu ubicación …",
    youAreIn: "Estás en {city}", comingSoon: "{city} llega pronto", viewCity: "Ver {city}", otherCity: "Elegir otra ciudad", denied: "Sin ubicación puedes elegir tu ciudad.", guide: "Guía", map: "Mapa", explore: "Explorar" },
  nl: { title: "Waar ben je nu?", subtitle: "Met je locatie openen we meteen jouw stad.", use: "Mijn locatie gebruiken", choose: "Zelf een stad kiezen", locating: "Locatie zoeken …",
    youAreIn: "Je bent in {city}", comingSoon: "{city} komt binnenkort", viewCity: "{city} bekijken", otherCity: "Andere stad kiezen", denied: "Zonder locatie kies je zelf een stad.", guide: "Gids", map: "Kaart", explore: "Ontdek" },
  da: { title: "Hvor er du lige nu?", subtitle: "Med din placering åbner vi din by med det samme.", use: "Brug min placering", choose: "Vælg by selv", locating: "Finder din placering …",
    youAreIn: "Du er i {city}", comingSoon: "{city} kommer snart", viewCity: "Se {city}", otherCity: "Vælg en anden by", denied: "Uden placering kan du selv vælge by.", guide: "Guide", map: "Kort", explore: "Udforsk" },
  sv: { title: "Var är du just nu?", subtitle: "Med din plats öppnar vi din stad direkt.", use: "Använd min plats", choose: "Välj stad själv", locating: "Hittar din plats …",
    youAreIn: "Du är i {city}", comingSoon: "{city} kommer snart", viewCity: "Visa {city}", otherCity: "Välj en annan stad", denied: "Utan plats kan du välja stad själv.", guide: "Guide", map: "Karta", explore: "Utforska" },
  ar: { title: "أين أنت الآن؟", subtitle: "بموقعك نفتح مدينتك مباشرة.", use: "استخدام موقعي", choose: "اختيار المدينة بنفسي", locating: "جارٍ تحديد موقعك …",
    youAreIn: "أنت في {city}", comingSoon: "{city} قريبًا", viewCity: "عرض {city}", otherCity: "اختيار مدينة أخرى", denied: "بدون الموقع يمكنك اختيار مدينتك بنفسك.", guide: "المرشد", map: "الخريطة", explore: "اكتشف" },
};
