export const messages: Record<string, string> = {
  POST_CLAIM_REVIEW_REQUIRED: "Diese Textfassung enthält eine gesperrte Zusage, Preis-, Fachangabe oder Anweisung. Bitte alle drei Texte, Einstiege und die Handlungsaufforderung mit den Quellen abgleichen und korrigieren. Die Freigabe und der Download bleiben bis dahin gesperrt.",
  PDF_TYPE: "Bitte eine gültige PDF-Datei mit dem Dateityp application/pdf verwenden.",
  PDF_SIZE_LIMIT: "Die PDF ist zu groß. Erlaubt sind höchstens 2 MiB.",
  BODY_TOO_LARGE: "Die Datei ist zu groß. PDF-Dateien dürfen höchstens 2 MiB haben.",
  PDF_PAGE_LIMIT: "Die PDF hat mehr als 20 Seiten. Bitte ein kürzeres Dokument auswählen.",
  PDF_TEXT_LIMIT: "Das Dokument enthält zu viel Text. Bitte einen kürzeren Auszug verwenden.",
  PDF_ENCRYPTED: "Die PDF ist verschlüsselt. Bitte eine unverschlüsselte Kopie bereitstellen.",
  PDF_ACTIVE_CONTENT: "Die PDF enthält Skripte oder Anhänge. Bitte eine einfache PDF ohne aktive Inhalte verwenden.",
  PDF_INVALID: "Die PDF ist beschädigt oder nicht lesbar. Bitte neu als PDF exportieren.",
  PDF_TIMEOUT: "Die Verarbeitung wurde sicher beendet. Bitte eine einfachere PDF verwenden.",
  PDF_NO_CANDIDATES: "Keine geeigneten Textaussagen gefunden. Bei Scans ist hier keine Texterkennung verfügbar. Bitte einen textbasierten Auszug oder den Kurzbrief verwenden.",
  PDF_BUSY: "Die Dokumentverarbeitung ist ausgelastet. Bitte kurz warten und erneut versuchen.",
  PDF_PREVIEW_EXPIRED: "Diese Vorschau ist abgelaufen oder nicht verfügbar. Bitte die PDF erneut prüfen.",
  PDF_ALREADY_SAVED: "Diese Aussagen sind bereits im Profil gespeichert. Es wurde nichts überschrieben.",
  PDF_CONTEXT_LIMIT: "Das Profil enthält zu viele Fakten oder Quellen. Bitte die Auswahl verkleinern oder bestehende Angaben prüfen.",
  THREE_THEMES_REQUIRED: "Uns fehlen noch ein paar Angaben für drei unterschiedliche Beiträge. Bitte bestätigte Fakten ergänzen. Es wurde kein Kontingent reserviert.",
  LIVE_TEXT_PAUSED: "KI-Textentwürfe sind derzeit pausiert. Es wurde kein neuer Auftrag gestartet.",
  USER_AI_BUDGET_EXHAUSTED: "Dein KI-Kostenlimit ist erreicht. Gespeicherte Beiträge bleiben verfügbar.",
  THEMES_REVIEW_REQUIRED: "Bitte die drei Themen für den aktuellen Faktenstand prüfen und bestätigen.",
  WORKSPACE_OFFLINE_ONLY: "Diese lokale Workspace-Funktion ist derzeit nicht freigegeben.",
  WORKSPACE_CONTEXT_STALE: "Deine Unternehmensangaben haben sich geändert. Dieser alte Entwurf kann nicht erneut freigegeben werden. Bitte einen neuen Entwurf aus dem aktuellen Faktenstand erstellen.",
  POST_REVIEW_REQUIRED: "Bitte alle drei gespeicherten Beiträge für diesen Stand prüfen und freigeben.",
  CREATIVE_ERASED: "Die Creative-Daten dieses Projekts wurden gelöscht.",
  CREATIVE_BRIEF_REVIEW_REQUIRED:
    "Die Bildgrundlage hat sich geändert. Bitte den Bildbrief erneut prüfen.",
  CREATIVE_KILL_SWITCH:
    "Bildaufträge sind derzeit global gesperrt. Es wurde kein neuer Auftrag gestartet.",
  CREATIVE_GLOBAL_LIMIT:
    "Das globale QA-Bildlimit ist erreicht. Bitte später erneut prüfen.",
  EDIT_REFERENCE_REQUIRED:
    "Bitte mindestens eine freigegebene Referenz auswählen.",
  OWNER_REQUIRED:
    "Diese Löschung kann nur die Inhaberin oder der Inhaber der Organisation durchführen.",
  CREATIVE_REVISION_STALE:
    "Die Creative-Daten wurden geändert. Bitte neu laden und die Löschung erneut bestätigen.",
  ASSET_INTEGRITY_FAILED:
    "Diese Bildquelle fehlt oder wurde verändert. Sie ist gesperrt. Bitte unveränderte Originaldatei wiederherstellen oder eine neue Quelle hochladen und prüfen.",
  CREATIVE_OUTPUT_INTEGRITY_FAILED:
    "Der Bildentwurf fehlt oder wurde verändert. Bitte einen neuen Mock-Entwurf erstellen.",
  MOCK_DISCLOSURE_REGENERATION_REQUIRED:
    "Dieser ältere Mock hat nicht die aktuelle Kennzeichnung. Bitte einen neuen Entwurf erstellen und prüfen.",

  CREATIVE_SNAPSHOT_STALE:
    "Text, Fakten oder Brand Kit haben sich geändert. Bitte den aktuellen Stand neu laden und einen neuen Bildentwurf erstellen.",
  CREATIVE_REVIEW_STALE:
    "Diese Bildversion stimmt nicht mehr mit der Prüfung überein. Bitte neu laden und erneut prüfen.",
  CREATIVE_REVIEW_REQUIRED:
    "Bitte dieses Bild und den zugehörigen gespeicherten Text zuerst gemeinsam prüfen.",
  CREATIVE_ATTACHMENT_REQUIRED:
    "Bitte den geprüften Bildentwurf zuerst an diesen Post anhängen.",
  CREATIVE_UNAVAILABLE:
    "Dieser Entwurf ist abgelaufen oder nicht verfügbar. Bitte einen neuen Mock-Entwurf erstellen.",
  CREATIVE_QUOTA_EXCEEDED:
    "Das Bild-/Video-QA-Limit ist erreicht oder eine Kostenreservierung noch offen. Bitte den Verlauf prüfen; es wird kein weiterer Auftrag gestartet.",
  BRAND_KIT_STALE:
    "Das Brand Kit wurde geändert. Bitte neu laden und die Angaben abgleichen.",
  ASSET_REVISION_STALE:
    "Die Bildangaben wurden geändert. Bitte neu laden und diese Version erneut prüfen.",
  APPROVED_ASSET_REQUIRED:
    "Eine Bildquelle ist nicht mehr freigegeben. Bitte die Mediathek und das Brand Kit prüfen.",
  APPROVED_LOGO_REQUIRED:
    "Bitte zuerst ein eigenes Logo in der Mediathek prüfen und freigeben.",
  APPROVED_PHOTO_REQUIRED:
    "Bitte zuerst die ausgewählten Aufnahmen in der Mediathek prüfen und freigeben.",
  IMAGE_UPLOAD_REJECTED:
    "Bild abgelehnt. Bitte PNG, JPEG oder WebP bis 3 MiB und 4096 × 4096 Pixel ohne Animation verwenden.",
  MEDIA_LIBRARY_LIMIT:
    "Die lokale QA-Mediathek ist voll (50 Bilder pro Projekt). Bitte nicht benötigte Dateien löschen.",

  CONFIRMED_FACTS_REQUIRED:
    "Bitte zuerst mindestens eine Unternehmensangabe bestätigen.",
  SHORTER_FACTS_REQUIRED:
    "Bitte höchstens 24 bestätigte Aussagen mit jeweils bis zu 500 Zeichen verwenden.",
  RATE_LIMITED:
    "Zu viele Generierungen. Bitte in einer Minute erneut versuchen.",
  CONCURRENT_LIMIT: "Es läuft bereits ein Auftrag oder das gleichzeitige Limit ist erreicht. Bitte kurz warten.",
  GLOBAL_BUDGET_EXHAUSTED:
    "Das gemeinsame KI-Budget ist aufgebraucht. Bitte den Betreiber kontaktieren.",
  PER_PACK_COST_LIMIT:
    "Die Kostengrenze für diesen Auftrag würde überschritten. Bitte den Betreiber kontaktieren.",
  STALE_VERSION:
    "Diese Version wurde bereits bearbeitet. Bitte den Verlauf neu laden; dein Entwurf bleibt hier.",
  PASSWORD_TOO_SHORT: "Bitte ein Passwort mit mindestens 12 Zeichen wählen.",
  INVALID_EMAIL: "Bitte eine gültige E-Mail-Adresse eingeben.",
  INVALID_TOKEN:
    "Dieser Link ist ungültig oder abgelaufen. Bitte einen neuen anfordern.",
  SIGN_IN_REQUIRED: "Bitte erneut anmelden.",
  STALE_REVISION:
    "In einem anderen Tab wurde etwas geändert. Dein Entwurf bleibt hier. Bitte Projekt neu laden und Änderungen abgleichen.",
  READ_ONLY: "Du hast für dieses Projekt nur Leserechte.",
  PROJECT_NOT_FOUND: "Dieses Projekt ist nicht verfügbar.",
  INVALID_INPUT: "Bitte die Eingaben prüfen.",
  INVALID_EMAIL_OR_PASSWORD: "E-Mail oder Passwort ist nicht korrekt.",
  EMAIL_NOT_VERIFIED: "Bitte zuerst deine E-Mail-Adresse bestätigen.",
  TOO_MANY_REQUESTS: "Zu viele Versuche. Bitte kurz warten.",
  QUOTA_EXHAUSTED:
    "Dein monatliches Kontingent ist aufgebraucht. Vorhandene Inhalte kannst du weiterhin bearbeiten und exportieren.",
  PROVIDER_NOT_CONFIGURED:
    "KI ist noch nicht konfiguriert. Bitte den Betreiber kontaktieren.",
};
export class ApiFailure extends Error {
  constructor(message: string, readonly code: string | undefined) { super(message); }
}
export async function api<T>(path: string, data?: unknown): Promise<T> {
  const response = await fetch(path, {
    method: data === undefined ? "GET" : "POST",
    credentials: "same-origin",
    headers: data === undefined ? {} : { "Content-Type": "application/json" },
    ...(data === undefined ? {} : { body: JSON.stringify(data) }),
  });
  const body = await response.json();
  if (!response.ok)
    throw new ApiFailure(
      messages[body.code] ??
        messages[body.error] ??
        body.message ??
        `Anfrage fehlgeschlagen (${response.status}). Bitte erneut versuchen.`,
      typeof body.code === "string" ? body.code : typeof body.error === "string" ? body.error : undefined,
    );
  return body as T;
}
