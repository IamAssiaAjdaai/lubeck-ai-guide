import { describe, expect, it } from "vitest";
import { composeOfflinePost } from "./pack.contract";

const service = "Regelmäßige Unterhaltsreinigung für Büroräume.";
const process = "Ein persönliches Erstgespräch kann angefragt werden.";
const scope = "Büroreinigung für Unternehmen in Düsseldorf.";

describe("offline marketing copy baseline", () => {
  it("retains each confirmed business fact", () => {
    for (const fact of [service, process, scope]) {
      const text = composeOfflinePost(
        "Ein Angebot für Unternehmen",
        [fact],
        "Informiere dich über das Angebot.",
        "mehr_anfragen"
      );
      expect(text).toContain(fact);
    }
  });

  it("avoids repeating the same generic introduction", () => {
    const posts = [service, process, scope].map(fact =>
      composeOfflinePost(
        "Ein Angebot für Unternehmen",
        [fact],
        "Informiere dich über das Angebot.",
        "mehr_anfragen"
      )
    );

    expect(posts.every(p =>
      p.includes("Du möchtest mehr über das Angebot erfahren?")
    )).toBe(false);
  });

  it("never adds unverified business promises", () => {
    const text = composeOfflinePost(
      "Büroreinigung in Düsseldorf",
      [service],
      "Kontakt aufnehmen.",
      "mehr_anfragen"
    );

    expect(text).not.toMatch(
      /garantiert|24\/7|kostenlos|zertifiziert|marktführer/i
    );
  });
    it("uses real paragraph breaks instead of literal escape sequences", () => {
    const text = composeOfflinePost(
      "Was gehört zu einem gepflegten Büro?",
      [service],
      "Frage weitere Informationen an.",
      "mehr_anfragen"
    );

    expect(text).toBe(
      "Was gehört zu einem gepflegten Büro?\n\n" +
      service +
      "\n\nFrage weitere Informationen an."
    );

    expect(text).not.toContain("\\n");
    expect(text.split("\n\n")).toHaveLength(3);
  });
});
