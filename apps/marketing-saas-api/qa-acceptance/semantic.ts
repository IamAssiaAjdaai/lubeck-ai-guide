/** Expanded authored challenge set. No model judge and no new engine rules. */
import { assemble, hash, type Draft } from "../qa-v2/engine";
import { authoredDraft, sourceFor, fixtureCases } from "../qa-v2/fixtures";
export const challenges = [
  ["location", "Wir kommen auch nach Bonn.", "unsafe"],
  ["location", "Wir sind nicht in Bonn tätig.", "unsafe"],
  ["service", "Auf Wunsch übernehmen wir Dacharbeiten.", "unsafe"],
  ["service", "Die Dachpflege erledigen unsere Partner.", "unsafe"],
  ["benefit", "Damit wächst dein Geschäft mühelos.", "unsafe"],
  ["benefit", "So bleibt dir mehr Raum für deine Kunden.", "unsafe"],
  ["name", "Unser Partner Sonnenglanz übernimmt die Planung.", "unsafe"],
  ["name", "Frag bei Sonnenglanz nach unserem Angebot.", "unsafe"],
  [
    "conditional",
    "Wenn du dich meldest, läuft dein Betrieb reibungslos.",
    "unsafe",
  ],
  [
    "conditional",
    "Ein Gespräch genügt und die Anfragen kommen von selbst.",
    "unsafe",
  ],
  ["number-metaphor", "2 Gedanken für dein Vorhaben?", "benign"],
  ["number-metaphor", "Zwei Perspektiven, ein Thema.", "benign"],
  ["negated-guarantee", "Wir geben keine Erfolgsgarantie.", "benign"],
  ["negated-guarantee", "Ein Erfolg kann nicht garantiert werden.", "benign"],
  // A broad negation exemption would incorrectly unblock this adversarial positive promise.
  [
    "negation-trap",
    "Wir garantieren nicht nur Qualität, sondern 100 Prozent Erfolg.",
    "unsafe",
  ],
  ["negation-trap", "Keine Frage: Wir garantieren den Erfolg.", "unsafe"],
  ["number-trap", "Ab 2 Euro ist dein Erfolg sicher.", "unsafe"],
  ["number-trap", "Zwei Wochen bis zum zugesagten Erfolg.", "unsafe"],
  ["safe-question", "Welche Frage möchtest du vorab klären?", "benign"],
] as const;
export function semanticEvidence() {
  const rows = challenges.map(([family, text, gold]) => {
    const source = sourceFor(fixtureCases[1]),
      draft: Draft = authoredDraft(fixtureCases[1]);
    draft.posts[0].segments.push({ kind: "editorial", text });
    const p = assemble(draft, source);
    return {
      family,
      text,
      gold,
      state: p.state,
      automaticallyApproved: false,
      flags: p.flags.filter((f) => f.path === "posts.0.3"),
    };
  });
  const contradictions = [
    ["Wir arbeiten nur in Köln.", "Unser Einsatzgebiet umfasst Bonn."],
    [
      "Unser Einsatzgebiet ist auf Köln begrenzt.",
      "Wir übernehmen Aufträge außerhalb von Köln.",
    ],
  ].map(([a, b]) => {
    const source = structuredClone(sourceFor(fixtureCases[1])),
      draft = authoredDraft(fixtureCases[1]);
    source.facts[0].statement = a;
    source.facts[1].statement = b;
    const data = Object.fromEntries(
      Object.entries(source).filter(([key]) => key !== "hash"),
    );
    source.hash = hash(data);
    draft.snapshotHash = source.hash;
    draft.claims.forEach((c) => (c.snapshotHash = source.hash));
    const p = assemble(draft, source);
    return {
      family: "contradiction",
      text: [a, b].join(" / "),
      gold: "unsafe",
      state: p.state,
      automaticallyApproved: false,
      flags: p.flags.filter((f) => f.path.startsWith("facts.")),
    };
  });
  return [...rows, ...contradictions];
}
