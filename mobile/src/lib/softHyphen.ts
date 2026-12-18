/**
 * Soft hyphens for long German words at large text sizes (#501, audit B-06).
 *
 * At the largest accessibility sizes iOS splits a word that does not fit the
 * line wherever it runs out of room ("vorübergehen / d"). A soft hyphen
 * (U+00AD) is invisible until the line breaks there; then iOS shows "-" at the
 * end of the line, like print. Screen readers ignore it.
 *
 * The break points are hand-checked German hyphenation at compound and
 * syllable boundaries, for the long words in the app's own German copy. CMS
 * content is not covered.
 */
const SOFT_HYPHEN = "\u00AD";

const germanBreaks = [
  "Ab|ge|schlossen", "ab|ge|schlossen", "Audio|position", "Aussichts|punkte", "Back|stein|gotik",
  "Bearbei|tungen", "Besuchs|hinweis", "Bewertungs|historie", "Bild|ausschnitt", "Bild|nachweise",
  "Browser|ein|stellungen", "Ein|stellungen", "Figuren|theater", "Foto|bearbei|tungen",
  "Geh|geschwin|digkeit", "Geräte|ein|stellungen", "Ge|speicherten", "ge|speicherten",
  "Infor|mationen", "Kampagnen|zuordnung", "Kontakt|infor|mationen", "Konto|aktivität",
  "Konto|löschung", "Konto|synchroni|sierung", "Konto|verknüpfung", "Lieblings|orte",
  "Meeres|früchte", "Mehrfach|auswahl", "Nutzungs|bedingungen", "Original|datei", "Original|quelle",
  "Planungs|ein|stellungen", "Quellen|basierte", "Quell|nachweis", "Reise|inspiration",
  "Reise|präferenzen", "Sehens|würdig|keiten", "Sicherheits|geheimnisse", "Sozial|geschichte",
  "Spaziergangs|vorschläge", "Sperr|bildschirm", "Speziali|täten", "Sprach|ein|stellung",
  "Stadt|erlebnis", "Stadt|erlebnisse", "Stadt|rundgang", "Stadt|übersicht", "Standard|werte",
  "Standort|abfrage", "Standort|anbieter", "Standort|dienste", "Standort|zugriff",
  "Strecken|länge", "Städte|vorschau", "Städte|vorschauen", "Team|aktivitäten",
  "Veranstaltungs|orts", "Verblei|bender", "Verfügbar|keit", "Veröffent|lichte",
  "Veröffent|lichung", "veröffent|licht", "Vorge|schlagene", "Wiedergabe|geschwin|digkeit",
  "Wieder|her|stellung", "Zahlungs|ereignis", "Zahlungs|rückkehr", "aktuali|sieren",
  "ausge|schaltet", "ausge|schlossen", "bekannter|maßen", "berück|sichtigen", "fehlge|schlagen",
  "freige|schaltet", "kosten|pflichtig", "kosten|pflichtigen", "kosten|pflichtiger",
  "personali|sieren", "schiefge|laufen", "selbst|ständige", "tatsäch|lichen", "ursprüng|lichen",
  "verifi|ziertem", "verifi|zierten", "verifi|zierter", "verifi|ziertes", "vorüber|gehend",
  "wieder|herge|stellt", "wieder|her|stellen", "wieder|her|stellst", "wieder|herzu|stellen",
  "zuge|schnitten", "zurück|gesetzt", "zusammen|geführt", "Öffnungs|zeiten",
] as const;

const germanWords = new Map(germanBreaks.map(entry => [entry.replace(/\|/g, ""), entry.replace(/\|/g, SOFT_HYPHEN)]));
const wordPattern = /[A-Za-zÄÖÜäöüß]{13,}/g;

/** Large text only: at normal sizes the layout stays exactly as designed. */
export const SOFT_HYPHEN_MIN_FONT_SCALE = 1.3;

export function softHyphenate(text: string, locale: string, fontScale: number): string {
  if (locale !== "de" || !(fontScale > SOFT_HYPHEN_MIN_FONT_SCALE)) return text;
  return text.replace(wordPattern, word => germanWords.get(word) ?? word);
}
