import { describe, expect, it } from "vitest";
import { assemblePack } from "./pack.contract";

import { applyCopywritingV2 } from "./copywriting-v2";

const input = {
  businessName: "Glanz Büroservice",
  goal: "mehr_anfragen" as const,
  audience: "Büroleitungen in Düsseldorf",
  channels: ["instagram" as const],
  facts: [
    { id: "service", statement: "Regelmäßige Unterhaltsreinigung für Büroräume.", sourceUrls: [] },
    { id: "process", statement: "Ein persönliches Erstgespräch kann angefragt werden.", sourceUrls: [] },
    { id: "scope", statement: "Büroreinigung für Unternehmen in Düsseldorf.", sourceUrls: [] },
  ],
};

const ids = ["service", "process", "scope"];

async function fixture() {
  return assemblePack({
    schemaVersion: 1,
    days: [
      "unternehmen_vorstellen",
      "leistung_erklaeren",
      "frage_stellen",
      "einblick_planen",
      "post_veroeffentlichen",
      "antworten_pruefen",
      "woche_auswerten",
    ].map((action, i) => ({
      day: i + 1,
      action,
      channel: "instagram",
      time: "09:00",
      factIds: [ids[i % 3]],
    })),
    posts: ids.map((id, i) => ({
      channel: "instagram",
      hook: [
        "Ein klarer Blick auf dein nächstes Projekt.",
        "Was ist dir bei deinem Dienstleister wichtig?",
        "Was brauchst du für deinen nächsten Schritt?",
      ][i],
      factIds: [id],
    })),
    hooks: [
      "Ein klarer Blick auf dein nächstes Projekt.",
      "Was ist dir bei deinem Dienstleister wichtig?",
      "Was brauchst du für deinen nächsten Schritt?",
    ],
    cta: "Du möchtest mehr erfahren? Schreib uns eine Nachricht.",
  }, input);
}

const copy = {
  schemaVersion: 2,
  posts: [
    { hook: "Büroräume im Blick", caption: input.facts[0].statement, cta: "Mehr Informationen anfragen.", factIds: ["service"] },
    { hook: "Der erste Schritt", caption: input.facts[1].statement, cta: "Erstgespräch anfragen.", factIds: ["process"] },
    { hook: "Für Unternehmen vor Ort", caption: input.facts[2].statement, cta: "Mehr über das Angebot erfahren.", factIds: ["scope"] },
  ],
};

describe("Copywriting V2 adapter", () => {
  it("assembles structured copy without changing fact bindings", async () => {
    const pack = applyCopywritingV2(await fixture(), copy, ids);
    expect(pack.posts[0].text).toContain(copy.posts[0].caption);
    expect(pack.posts[1].text).toContain(copy.posts[1].cta);
    expect(pack.posts.map(p => p.factIds[0])).toEqual(ids);
    expect(pack.editorialStatus).toBe("draft");
  });

  it("rejects unknown fact IDs", async () => {
    const pack = await fixture();
    const bad = structuredClone(copy);
    bad.posts[1].factIds = ["unknown"];
    expect(() => applyCopywritingV2(pack, bad, ids)).toThrow();
  });

  it("rejects mismatched theme assignments", async () => {
    const pack = await fixture();
    const bad = structuredClone(copy);
    bad.posts[0].factIds = ["process"];
    expect(() => applyCopywritingV2(pack, bad, ids)).toThrow("COPYWRITING_THEME_MISMATCH");
  });
});


describe("Copywriting V2 claim safety", () => {
  it("rejects unsupported guarantees even with valid fact IDs", async () => {
    const pack = await fixture();
    const unsafe = structuredClone(copy);

    unsafe.posts[0].caption =
      "Wir garantieren 100 % Erfolg bei jeder Reinigung.";

    expect(() =>
      applyCopywritingV2(pack, unsafe, ids)
    ).toThrow("COPYWRITING_CLAIM_REVIEW_REQUIRED");
  });
});
