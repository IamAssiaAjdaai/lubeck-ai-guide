import { useState, type FormEvent } from "react";

export default function TesterGuide({ liveText = false }: { liveText?: boolean }) {
  const [downloaded, setDownloaded] = useState(false);

  function download(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = new FormData(event.currentTarget);
    const feedback = [
      "Wirkfaden · Rückmeldung zum Produkttest",
      `Letzter erreichter Schritt: ${input.get("step")}`,
      `Wie leicht fiel dir der Ablauf? ${input.get("ease")} von 5`,
      `Textqualität (1–5): ${input.get("quality") || "keine Angabe"}`,
      `Nutzen für mein Unternehmen (1–5): ${input.get("usefulness") || "keine Angabe"}`,
      `Geschätzte Zeitersparnis in Minuten: ${input.get("minutes") || "keine Angabe"}`,
      `Zahlungsbereitschaft pro Monat: ${input.get("price") || "keine Angabe"}`,
      `Rückmeldung: ${String(input.get("note")).trim()}`,
    ].join("\n\n");
    const url = URL.createObjectURL(new Blob([feedback], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "wirkfaden-feedback.txt";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setDownloaded(true);
  }

  return (
    <details className="panel tester-guide">
      <summary>Produkttest · Anleitung und Rückmeldung</summary>
      <p>Teste mit einem fiktiven Unternehmen. Verwende erfundene Angaben und eigene Testbilder ohne personenbezogene Daten.</p>
      <ol>
        <li>Lege ein Unternehmen an. Bestätige drei Angaben zum Angebot, zur Anfrage und zur Vorbereitung.</li>
        <li>Wähle unter „Erstellen“ Ziel, Kanal und Zielgruppe. Bestätige die Strategie und erstelle drei Testbeiträge.</li>
        <li>Bearbeite und prüfe die Beiträge. Wenn du ein Bild testen möchtest, erstelle im Beitrag eine gekennzeichnete Testgrafik und prüfe sie zusammen mit dem Text.</li>
        <li>Plane einen gespeicherten Beitrag im Kalender. Lade die freigegebenen Texte oder das Paket mit Bild herunter.</li>
      </ol>
      <p>{liveText ? "Textentwürfe können per KI erstellt werden, wenn die Testleitung den Zugang freigeschaltet hat." : "Die Inhalte entstehen aus lokalen Vorlagen."} Termine sind Erinnerungen für deine eigene Planung. Bitte veröffentliche die Testinhalte nicht.</p>
      <form onSubmit={download} onInput={() => setDownloaded(false)}>
        <fieldset>
          <legend>Deine Rückmeldung</legend>
          <label>Wie weit bist du gekommen?
            <select name="step" required defaultValue="">
              <option value="" disabled>Bitte auswählen</option>
              <option>Unternehmen anlegen</option><option>Fakten bestätigen</option>
              <option>Strategie bestätigen</option><option>Beiträge erstellen und prüfen</option>
              <option>Bild prüfen</option><option>Beitrag im Kalender planen</option><option>Export herunterladen</option>
            </select>
          </label>
          <label>Wie leicht fiel dir der Ablauf?
            <select name="ease" required defaultValue="">
              <option value="" disabled>Bitte auswählen</option>
              <option value="1">1 · sehr schwer</option><option value="2">2 · eher schwer</option>
              <option value="3">3 · teils, teils</option><option value="4">4 · eher leicht</option>
              <option value="5">5 · sehr leicht</option>
            </select>
          </label>
          {[["quality", "Wie gut sind die Texte?"], ["usefulness", "Wie hilfreich wären sie für deinen Betrieb?"]].map(([key, label]) =>
            <label key={key}>{label} (optional)<select name={key} defaultValue="">
              <option value="">Keine Angabe</option>
              {[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n}{n === 1 ? " · sehr gering" : n === 5 ? " · sehr hoch" : ""}</option>)}
            </select></label>)}
          <label>Wie viele Minuten Arbeit würdest du sparen? (optional)
            <input name="minutes" type="number" min={0} max={600} step={1} />
          </label>
          <label>Welchen monatlichen Preis würdest du für den erwarteten Nutzen zahlen? (optional)
            <select name="price" defaultValue="">
              <option value="">Keine Angabe</option><option>0 € · Ich würde nicht zahlen</option>
              {[49, 79, 149, 249].map(price => <option key={price}>{price} €</option>)}
            </select>
          </label>
          <p>Die Preise sind Fragen für den Test. Du schließt kein Abo ab.</p>
          <label>Was hat geklappt oder dich aufgehalten? (optional)
            <textarea name="note" rows={3} maxLength={1500} />
          </label>
          <button type="submit" className="button secondary">Rückmeldung herunterladen</button>
        </fieldset>
      </form>
      <p>Die Datei bleibt bei dir. Gib sie an die Person weiter, die dich zum Test eingeladen hat.</p>
      {downloaded && <p role="status">Deine Rückmeldung wurde zum Download vorbereitet.</p>}
    </details>
  );
}
