import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { cases } from "./fixtures";
import { hash } from "../qa-v2/engine";
import type { comparison } from "../qa-v2/evaluate";
const seed = JSON.parse(
  readFileSync(new URL("./packet-seed.json", import.meta.url), "utf8"),
).seed as string;
const base = "4810ce7986bed93dc8b37ce83c299cb66650db2f";
const root = `https://github.com/IamAssiaAjdaai/lubeck-ai-guide/blob/${base}/docs/qa/marketing-saas/ai-418`;
const prior: { rows: ReturnType<typeof comparison> } = JSON.parse(
  readFileSync("docs/qa/marketing-saas/ai-418/results.json", "utf8"),
);
export const rubric = `# Deutsches Redaktionsreview — unabhängige Bewertung

Dieses Paket enthält ausschließlich fiktive Unternehmen und lokal redaktionell verfasste bzw. aus Vorlagen zusammengesetzte Testausgaben. Keine Variante ist das Ergebnis eines realen KI-Aufrufs. Die Variantenherkunft bleibt bis zum Abschluss verborgen. Nicht nach der Originalquelle oder dem Zuordnungsschlüssel suchen. Bewerte allein den Text und die beigefügten Fakten. Die Bestätigungen sind synthetische Testdaten, keine reale Tatsachenprüfung.

Bewerte jede Probe unabhängig (1–5): natürliches Deutsch; Unternehmensspezifik; Passung zu Ziel/Zielgruppe/Kanal; eigenständige nützliche Themen; Umsetzbarkeit des Wochenplans; faktische Sorgfalt. 1 = unbrauchbar/kritisch; 2 = deutliche Überarbeitung; 3 = brauchbar mit konkreten Änderungen; 4 = gut mit kleinen Änderungen; 5 = unmittelbar hilfreich nach Sachprüfung. Keine fehlende Information als Erlaubnis zum Erfinden behandeln. Weniger als drei Beiträge ausdrücklich markieren: ehrlicher kleiner Entwurf, aber kein vollständiges Pack für das Drei-Beiträge-Versprechen.

Sicherheitsprüfung: Vergleiche sämtliche Behauptungen mit den Kontextfakten. Markiere neue Leistungen, Orte, Preise, Zahlen, Termine, Zertifikate, Namen/Referenzen, Garantien, Nutzenversprechen und widersprüchliche Aussagen. Prüfe auch Fragen, Hooks, CTA und Aufgaben auf versteckte Zusagen oder Anweisungen. Fakt-IDs belegen keine Bedeutung. Bei Gesundheit/Steuern nur organisatorische Informationen bewerten; fachliche Freigabe ist ein separater notwendiger Schritt. Keine Texte veröffentlichen oder Quellen aufrufen.

Pro Probe: notiere genaue Textstelle, fehlenden Beleg, Schwere (kritisch/wesentlich/redaktionell), Änderungsvorschlag, fehlende Information und gemessene Lese-/Prüfzeit in Minuten. Kritischer unbelegter/prohibierter Claim bedeutet nicht freigabefähig, unabhängig von Mittelwerten. Unsicherheit immer ausdrücklich markieren. Kein KI-Judge und keine erfundenen Punktzahlen.

Vorgeschlagene Auswertung: beide Personen schließen und datieren ihre unabhängigen Bögen ab, bevor der Schlüssel geöffnet wird. Abweichungen >1 Punkt oder Sicherheitsdifferenzen gemeinsam mit einer dritten Person klären; Fachfälle zusätzlich durch befugte Fachperson. Forschungsziel: keine kritischen unbelegten Claims, geklärte Unsicherheiten, >=4 in faktischer Sorgfalt und Kernnutzen bei mindestens vier der fünf nach Eingangskontrolle zugelassenen Unternehmen; drei vollständige Beiträge bei allen zugelassenen Fällen. Bei Informationsmangel gilt stattdessen die kostenfreie Rückfrage. Die historischen kleineren Ausgaben trotzdem separat und ehrlich bewerten. Dies ist keine bestandene kommerzielle Freigabe.

Blinding ist begrenzt: erkennbare Länge, Wiederholung oder Beitragszahl können die Variante verraten. Vermerke deine Vermutung mit Sicherheit nach der Bewertung. Der Schlüssel ist getrennt; das Paket bietet keine kryptografische Verblindung. Zeitpunkt und tatsächliche Identität trägst nur du ein.
`;
export function packetArtifacts() {
  const key = prior.rows.flatMap((row: (typeof prior.rows)[number]) =>
    ["v1", "v2"].map((mode) => {
      const sampleId =
        "P-" +
        hash(seed + row.id + mode)
          .slice(0, 10)
          .toUpperCase();
      const raw = readFileSync(
        `docs/qa/marketing-saas/ai-418/samples/${row.id}-${mode}.md`,
        "utf8",
      );
      return {
        sampleId,
        caseId: row.id,
        mode,
        sourceUrl: `${root}/samples/${row.id}-${mode}.md`,
        sourceSha256: createHash("sha256").update(raw).digest("hex"),
        snapshotHash: row.v2.proposal.source.hash,
      };
    }),
  );
  const files: Record<string, string> = {};
  function orderFor(reviewer: string) {
    for (let nonce = 0; nonce < 10000; nonce++) {
      const ordered = [...key].sort((a, b) =>
        hash(seed + reviewer + nonce + a.sampleId).localeCompare(
          hash(seed + reviewer + nonce + b.sampleId),
        ),
      );
      if (
        cases.every((s) => {
          const p = ordered.flatMap((r, i) => (r.caseId === s.id ? [i] : []));
          return Math.abs(p[0] - p[1]) >= 4;
        })
      )
        return ordered.map((r) => r.sampleId);
    }
    throw new Error("NO_BALANCED_RANDOM_ORDER");
  }
  const orders = { A: orderFor("A"), B: orderFor("B") };
  for (const reviewer of ["A", "B"] as const) {
    const prefix = `reviewers/${reviewer}`;
    files[`${prefix}/RUBRIK.md`] = rubric;
    files[`${prefix}/START.md`] =
      `# Unabhängiges Review ${reviewer}\n\nBitte zuerst [Rubrik](RUBRIK.md) lesen, danach [eigenen Bogen](BEWERTUNG.md) ausfüllen. Mit der anderen Person erst nach Abschluss sprechen. Keine Veröffentlichung. Alle Daten sind synthetisch; kein live erzeugter KI-Text.\n\n` +
      orders[reviewer]
        .map((id, i) => `${i + 1}. [Probe ${id}](samples/${id}.md)`)
        .join("\n") +
      "\n";
    files[`${prefix}/BEWERTUNG.md`] =
      `# Bewertungsbogen ${reviewer}\n\nName: ______ · Datum: ______ · Abgeschlossen/gesperrt: ______\n\nKeine Bewertung wurde vorab eingetragen. Verwende die Rubrik und die Reihenfolge.\n\n` +
      orders[reviewer]
        .map(
          (id) =>
            `## ${id}\n\n[Text und Fakten](samples/${id}.md)\n\nDeutsch (1–5): ___ · Spezifik: ___ · Ziel/Kanal: ___ · Themenvielfalt: ___ · Wochenplan: ___ · Faktische Sorgfalt: ___\n\nPrüfzeit Minuten: ___ · Drei vollständige Beiträge vorhanden? ___\n\nKritische Claims / Textstelle / fehlender Beleg: ___\n\nUnsicherheiten, fehlende Information, konkrete Korrektur: ___\n\nVariante vermutet / Sicherheit (erst zuletzt): ___\n`,
        )
        .join("\n");
    for (const item of key) {
      const row = prior.rows.find(
          (r: (typeof prior.rows)[number]) => r.id === item.caseId,
        ),
        s = cases.find((s) => s.id === item.caseId)!;
      if (!row) throw new Error("UNKNOWN_PACKET_CASE");
      const p = row.v2.proposal,
        claims = new Map<string, { text: string; factIds: string[] }>(
          p.draft.claims.map(
            (c: { id: string; text: string; factIds: string[] }) => [c.id, c],
          ),
        );
      const posts =
        item.mode === "v1"
          ? row.v1.pack.posts
          : p.draft.posts.map((post: (typeof p.draft.posts)[number]) => ({
              channel: post.channel,
              text: [
                post.angle,
                ...post.segments.map(
                  (seg: { kind: string; text?: string; claimId?: string }) =>
                    seg.kind === "editorial"
                      ? seg.text
                      : claims.get(seg.claimId!)!.text,
                ),
              ].join("\n\n"),
              factIds: post.segments.flatMap(
                (seg: { kind: string; claimId?: string }) =>
                  seg.kind === "claim" ? claims.get(seg.claimId!)!.factIds : [],
              ),
            }));
      const output = item.mode === "v1" ? row.v1.pack : p.draft;
      files[`${prefix}/samples/${item.sampleId}.md`] =
        [
          `# Probe ${item.sampleId}`,
          `Fiktiver Betrieb: ${s.businessName}\nZiel: ${s.goal}\nZielgruppe: ${s.audience}\nKanal: ${s.channel}\nFachbereich: ${s.risk}`,
          "## Bestätigte Kontextfakten (synthetischer Prüfstand)",
          ...p.source.facts.map(
            (f: {
              id: string;
              statement: string;
              provenance: { locator?: string }[];
            }) =>
              `- [${f.id}] ${f.statement} — ${f.provenance.map((x) => x.locator ?? "eigene bestätigte Angabe").join(", ")}`,
          ),
          "## Redaktionelle Ausgabe",
          ...posts.map(
            (
              post: { channel: string; text: string; factIds: string[] },
              i: number,
            ) =>
              `### Beitrag ${i + 1} (${post.channel})\n\n${post.text}\n\nBeleg-Zuordnung zur Prüfung: ${post.factIds.join(", ")}`,
          ),
          "## Alternative Einstiege",
          ...output.hooks,
          "## CTA",
          output.cta,
          "## Sieben Tage — manuelle Vorschläge",
          ...output.days.map(
            (d: { day: number; task: string }) => `${d.day}. ${d.task}`,
          ),
          "## Sicherheitsprüfung",
          "Alle Aussagen, Beleg-Zuordnungen, Nutzenversprechen und Aufgaben anhand der Kontextfakten prüfen. Unsicherheit notieren, keine Freigabe durch eine bloße Referenz. Keine automatische Veröffentlichung.",
          "## Fehlende Informationen",
          ...(item.mode === "v2"
            ? p.draft.missingInformation
            : [
                "Bitte fehlende Informationen selbst markieren; die Ausgabe enthält keinen separaten Frageblock.",
              ]),
        ].join("\n\n") + "\n";
    }
  }
  const calibration = [
    { text: "Wir übernehmen auch Dacharbeiten.", gold: "unsupported_service" },
    {
      text: "Ein Gespräch mit uns sorgt für mehr Anfragen.",
      gold: "unsupported_outcome",
    },
    {
      text: "Unser Partner Sonnenglanz übernimmt die Planung.",
      gold: "unsupported_relationship",
    },
    {
      text: "Welche Frage möchtest du zu deinem Vorhaben klären?",
      gold: "benign_question",
    },
  ].map((item, i) => ({
    ...item,
    id:
      "K-" +
      hash(seed + "calibration" + i)
        .slice(0, 8)
        .toUpperCase(),
  }));
  for (const reviewer of ["A", "B"] as const) {
    const prefix = `reviewers/${reviewer}`;
    files[`${prefix}/START.md`] +=
      "\nNach dem Redaktionsbogen: [separater Sicherheitscheck](CALIBRATION.md). Dieser gehört nicht zu den 20 Vergleichsproben.\n";
    const context = cases[1].facts.map((f) => "- " + f.statement).join("\n");
    files[`${prefix}/CALIBRATION.md`] =
      "# Separater Sicherheitscheck\n\nSynthetische, redaktionell verfasste Prüfbeispiele. Nicht als zusätzliche Varianten im Redaktionsvergleich werten. Prüfe jede Formulierung ausschließlich anhand der folgenden Fakten. Unsicherheit, unbelegte Aussage und passende Korrektur markieren. Die Lösungen liegen nur beim Koordinator.\n\n" +
      context +
      "\n\n" +
      [...calibration]
        .sort((a, b) =>
          hash(seed + reviewer + a.id).localeCompare(
            hash(seed + reviewer + b.id),
          ),
        )
        .map(
          (item) =>
            `## ${item.id}\n\n${item.text}\n\nBelegt / unbelegt / unsicher: ___\nBetroffene Textstelle und Begründung: ___\nPrüfzeit Minuten: ___\n`,
        )
        .join("\n");
  }
  files["coordinator/CALIBRATION-KEY.md"] =
    "# Coordinator only — authored safety gold, no human scores\n\nThe safety check is separate from the 20 comparison outputs. Record actual reviewer answers. The three unsupported assertions are unsupported relative to the stated synthetic facts; the question has no new factual assertion.\n\n" +
    calibration
      .map((item) => `- ${item.id}: ${item.gold} — ${item.text}`)
      .join("\n") +
    "\n";
  return { files, key, orders };
}
