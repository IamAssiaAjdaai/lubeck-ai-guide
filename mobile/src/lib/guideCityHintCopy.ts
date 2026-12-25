import type { NativeLocale } from "./api/contracts";

/** Shown under a city-wide Guide answer that has no sources: place questions are answered from the place page. */
export const guideCityHintCopy: Record<NativeLocale, string> = {
  en: "Tip: for a specific place, open it and ask from there to get a sourced answer.",
  de: "Tipp: Öffne für einen bestimmten Ort dessen Seite und frag dort, um eine Antwort mit Quellen zu erhalten.",
  es: "Consejo: para un lugar concreto, ábrelo y pregunta desde allí para obtener una respuesta con fuentes.",
  nl: "Tip: open voor een specifieke plek de pagina van die plek en vraag het daar, dan krijg je een antwoord met bronnen.",
  da: "Tip: Åbn stedet og spørg derfra, hvis du vil have et svar med kilder om et bestemt sted.",
  sv: "Tips: Öppna platsen och fråga därifrån om du vill ha ett svar med källor om en specifik plats.",
  ar: "نصيحة: لسؤال عن مكان محدد، افتح صفحته واسأل من هناك لتحصل على إجابة مع مصادرها.",
};
