import { describe, expect, it } from "vitest";
import { validateCopywritingV2 } from "./pack.contract";

const facts = ["fact-service", "fact-process", "fact-scope"];

const valid = {
  schemaVersion: 2,
  posts: facts.map((id, i) => ({
    hook: `Ein Thema für Beitrag ${i + 1}`,
    caption: `Ein sachlicher Beispieltext für Beitrag ${i + 1}.`,
    cta: "Mehr Informationen anfragen.",
    factIds: [id],
  })),
};

describe("Copywriting V2 validation", () => {
  it("accepts three correctly assigned theme facts", () => {
    expect(validateCopywritingV2(valid, facts)).toEqual(valid);
  });

  it("rejects unknown or misplaced fact references", () => {
    const invalid = structuredClone(valid);
    invalid.posts[1].factIds = ["unapproved"];

    expect(() => validateCopywritingV2(invalid, facts))
      .toThrow("COPYWRITING_THEME_MISMATCH");
  });

  it("rejects duplicate theme facts", () => {
    expect(() =>
      validateCopywritingV2(valid, [
        "fact-service",
        "fact-service",
        "fact-scope",
      ]),
    ).toThrow("INVALID_THEME_FACTS");
  });

  it("rejects incomplete copywriting", () => {
    expect(() =>
      validateCopywritingV2(
        { ...valid, posts: valid.posts.slice(0, 2) },
        facts,
      ),
    ).toThrow();
  });
});
