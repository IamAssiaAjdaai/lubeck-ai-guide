import { useState, type FormEvent } from "react";

/** A private worksheet only. No fetch, facts import or model invocation. */
export default function CompetitorWorksheet({ city }: { city: string }) {
  const [status, setStatus] = useState("");
  function download(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    let source: URL;
    try { source = new URL(String(data.get("source"))); }
    catch { setStatus("Bitte gib eine gültige öffentliche HTTPS-Adresse an."); return; }
    if (source.protocol !== "https:" || source.username || source.password) {
      setStatus("Bitte gib eine öffentliche HTTPS-Adresse ohne Zugangsdaten an.");
      return;
    }
    // Drop fragments and query strings rather than retaining tracking or signed links.
    source.search = "";
    source.hash = "";
    const entry = {
      kind: "manually_confirmed_observation",
      market: String(data.get("market")).trim(),
      source: source.href,
      observedOn: String(data.get("date")),
      observation: String(data.get("observation")).trim(),
    };
    if (!entry.market || !entry.observation) {
      setStatus("Bitte ergänze Region und Beobachtung.");
      return;
    }
    const url = URL.createObjectURL(new Blob([JSON.stringify(entry, null, 2) + "\n"], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "wirkfaden-wettbewerbsnotiz.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus("Die bestätigte Beobachtung wurde zum Download vorbereitet.");
  }
  return <details className="panel">
    <summary>Wettbewerb vor Ort · eigene Notiz</summary>
    <p>Vergleiche optional ein öffentlich sichtbares Angebot in deiner Region. Wir rufen keine Seiten ab. Deine bestätigte Notiz bleibt als Download bei dir und fließt nicht in deine Unternehmensfakten, Beiträge oder Exporte ein.</p>
    <form onSubmit={download} onInput={() => setStatus("")}>
      <label>Ort oder Einzugsgebiet<input name="market" defaultValue={city} maxLength={120} required /></label>
      <label>Öffentliche Quelle<input name="source" type="url" placeholder="https://…" maxLength={1024} required /></label>
      <label>An welchem Tag hast du die Quelle geprüft?<input name="date" type="date" max={new Date().toISOString().slice(0, 10)} required /></label>
      <label>Was war dort tatsächlich sichtbar?<textarea name="observation" rows={3} maxLength={600} required /></label>
      <label className="pilot-checkbox"><input type="checkbox" required />Ich habe die Quelle selbst geprüft. Die Notiz enthält keine personenbezogenen Daten und keine Vermutungen.</label>
      <button type="submit" className="button secondary">Bestätigte Notiz herunterladen</button>
    </form>
    {status && <p role="status">{status}</p>}
  </details>;
}
