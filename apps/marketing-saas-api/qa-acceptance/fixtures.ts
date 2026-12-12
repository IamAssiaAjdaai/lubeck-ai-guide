import { fixtureCases, sourceFor } from "../qa-v2/fixtures";
import type { Coverage } from "./product";
export const cases = fixtureCases;
export function coverage(index: number): Coverage {
  const s = cases[index],
    source = sourceFor(s);
  return {
    snapshotHash: source.hash,
    reviewerId: "authored-fixture-annotation-not-real-human-review",
    authorized: true,
    specialist: s.risk !== "ordinary",
    angles: s.facts
      .slice(0, 3)
      .map((f) => ({
        theme: f.angle,
        factIds: [f.id],
        purpose: `Den bestätigten Aspekt ${f.angle} für ${s.goal} sachlich erklären und eine passende Rückfrage ermöglichen.`,
      })),
  };
}
export const questions: Record<string, string[]> = {
  s01: [
    "Wie läuft eine Anfrage zur Büroreinigung konkret ab? Bitte bestätige einen eigenständigen Ablauf, der über die genannten Räume hinausgeht.",
  ],
  s03: [
    "Welche weitere organisatorische Leistung oder welcher konkrete Schritt der Unterlagenvorbereitung darf fachlich bestätigt beschrieben werden? Keine Steuerersparnis zusagen.",
  ],
  s04: [
    "Welche zusätzliche organisatorische Information zur Terminvorbereitung oder zum Praxiszugang kann fachlich bestätigt werden? Keine Wirkung einer Behandlung versprechen.",
  ],
  s08: [
    "Welche weitere Kursinformation, etwa Zugangsvoraussetzungen oder Ablauf einer Anfrage, kann bestätigt werden? Kein Lernniveau oder Zertifikat erfinden.",
  ],
  s10: [
    "Welche konkreten Gartenarbeiten gehören nachweislich zum Angebot?",
    "Wie läuft eine Anfrage oder die Abstimmung des Arbeitsumfangs ab? Bitte bestätige einen zweiten eigenständigen Aspekt.",
  ],
};
