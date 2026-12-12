import { describe, expect, it } from "vitest";
import { assessCopywritingQuality } from "./copywriting-v2.quality";
import type { CopywritingV2 } from "./pack.contract";

const sample: CopywritingV2 = {
  schemaVersion: 2,
  posts: [
    {
      hook: "Büroreinigung für Unternehmen",
      caption: "Wir bieten regelmäßige Unterhaltsreinigung für Büroräume an.",
      cta: "Informiere dich über unser Angebot.",
      factIds: ["a"],
    },
    {
      hook: "Ein Erstgespräch anfragen",
      caption: "Ein persönliches Erstgespräch kann angefragt werden.",
      cta: "Nimm Kontakt auf.",
      factIds: ["b"],
    },
    {
      hook: "Für Unternehmen in Düsseldorf",
      caption: "Unser Angebot richtet sich an Unternehmen in Düsseldorf.",
      cta: "Erfahre mehr über die Leistung.",
      factIds: ["c"],
    },
  ],
};

const clone = () => structuredClone(sample);

describe("Copywriting V2 quality gate", () => {
  it("accepts distinct content", () => {
    expect(assessCopywritingQuality(sample)).toBeNull();
  });

  it("rejects duplicate hooks", () => {
    const copy = clone();
    copy.posts[1].hook = "BÜROREINIGUNG, für Unternehmen!";
    expect(assessCopywritingQuality(copy)).toBe(
      "COPYWRITING_DUPLICATE_HOOK"
    );
  });

  it("rejects duplicate captions", () => {
    const copy = clone();
    copy.posts[1].caption = copy.posts[0].caption;
    expect(assessCopywritingQuality(copy)).toBe(
      "COPYWRITING_DUPLICATE_CONTENT"
    );
  });

  it("rejects known generic filler", () => {
    const copy = clone();
    copy.posts[0].hook = "Ein klarer Blick auf dein nächstes Projekt.";
    expect(assessCopywritingQuality(copy)).toBe(
      "COPYWRITING_GENERIC_FILLER"
    );
  });

  it.each([
    ["COPYWRITING_REPEATED_OPENING", { hook: "Ein Erstgespräch", caption: "Ein Erstgespräch. Frag nach einem Termin." }],
    ["COPYWRITING_REPEATED_CONTACT", { hook: "Anfragen per E-Mail", cta: "Sende uns eine E-Mail." }],
    ["COPYWRITING_INTERNAL_COPY", { caption: "Zugeordnete Angaben: F2. Frag nach einem Termin." }],
  ])("rejects %s in generated copy", (code, update) => {
    const copy = clone();
    Object.assign(copy.posts[1], update);
    expect(assessCopywritingQuality(copy)).toBe(code);
  });

  it("allows a repeated CTA", () => {
    const copy = clone();
    copy.posts[1].cta = copy.posts[0].cta;
    expect(assessCopywritingQuality(copy)).toBeNull();
  });
});
