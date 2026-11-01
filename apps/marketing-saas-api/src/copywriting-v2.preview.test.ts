import { describe, it } from "vitest";
import { assemblePack, type PackInput } from "./pack.contract";
import { applyCopywritingV2 } from "./copywriting-v2";

const input: PackInput = {
  businessName: "Glanz Büroservice",
  goal: "mehr_anfragen",
  audience: "Büroleitungen in Düsseldorf",
  channels: ["instagram"],
  facts: [
    {
      id: "service",
      statement: "Regelmäßige Unterhaltsreinigung für Büroräume.",
      sourceUrls: [],
    },
    {
      id: "process",
      statement: "Ein persönliches Erstgespräch kann angefragt werden.",
      sourceUrls: [],
    },
    {
      id: "scope",
      statement: "Büroreinigung für Unternehmen in Düsseldorf.",
      sourceUrls: [],
    },
  ],
};

const factIds = ["service", "process", "scope"];

describe("Offline Copywriting V2 preview", () => {
  it("prints three source-linked German post drafts", () => {
    const selection = {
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
        factIds: [factIds[i % 3]],
      })),
      posts: factIds.map((id, i) => ({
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
    };

    const base = assemblePack(selection, input);

    const copy = {
      schemaVersion: 2,
      posts: [
        {
          hook: "Was gehört zu einem gepflegten Büro?",
          caption:
            "Glanz Büroservice bietet regelmäßige Unterhaltsreinigung für Büroräume an. Du möchtest mehr über die Leistung erfahren?",
          cta: "Frage weitere Informationen an.",
          factIds: ["service"],
        },
        {
          hook: "Wie beginnt eine Zusammenarbeit?",
          caption:
            "Bei Glanz Büroservice kannst du ein persönliches Erstgespräch anfragen.",
          cta: "Nimm Kontakt auf und frage ein Erstgespräch an.",
          factIds: ["process"],
        },
        {
          hook: "Büroreinigung für Unternehmen in Düsseldorf",
          caption:
            "Glanz Büroservice bietet Büroreinigung für Unternehmen in Düsseldorf an.",
          cta: "Informiere dich über das Angebot.",
          factIds: ["scope"],
        },
      ],
    };

    const result = applyCopywritingV2(base, copy, factIds);

    for (const [i, post] of result.posts.entries()) {
      console.log(`\n========== POST ${i + 1} ==========`);
      console.log(`Kanal: ${post.channel}`);
      console.log(`Fact ID: ${post.factIds.join(", ")}`);
      console.log(post.text);
    }
  });
});
