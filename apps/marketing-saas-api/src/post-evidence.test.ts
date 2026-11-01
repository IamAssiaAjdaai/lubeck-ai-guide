import { describe, expect, it } from "vitest";
import { hasValidPostEvidence } from "./post-evidence";
import type { Pack } from "./pack.contract";

const base: Pack = {
  schemaVersion: 1,
  businessName: "Synthetic QA",
  goal: "mehr_anfragen",
  audience: "Büroleitungen",
  language: "de-DE",
  days: [],
  posts: [
    { channel: "instagram", text: "Post A", factIds: ["a"] },
    { channel: "instagram", text: "Post B", factIds: ["b"] },
    { channel: "instagram", text: "Post C", factIds: ["c"] },
  ],
  hooks: [],
  cta: "Kontakt",
  facts: [
    { id: "a", statement: "Wir reinigen Büros.", sourceUrls: [] },
    { id: "b", statement: "Erstgespräch anfragbar.", sourceUrls: [] },
    { id: "c", statement: "In Düsseldorf.", sourceUrls: [] },
  ],
  editorialStatus: "draft",
};

describe("saved post evidence integrity", () => {
  it("accepts valid source references", () => {
    expect(hasValidPostEvidence(base)).toBe(true);
  });

  it("blocks missing source references", () => {
    const pack = structuredClone(base);
    pack.posts[0].factIds = ["missing"];
    expect(hasValidPostEvidence(pack)).toBe(false);
  });

  it("blocks posts without references", () => {
    const pack = structuredClone(base);
    pack.posts[1].factIds = [];
    expect(hasValidPostEvidence(pack)).toBe(false);
  });

  it("blocks duplicate references", () => {
    const pack = structuredClone(base);
    pack.posts[0].factIds = ["a", "a"];
    expect(hasValidPostEvidence(pack)).toBe(false);
  });

  it("blocks duplicate fact identifiers", () => {
    const pack = structuredClone(base);
    pack.facts[1].id = "a";
    expect(hasValidPostEvidence(pack)).toBe(false);
  });

  it("blocks empty statements", () => {
    const pack = structuredClone(base);
    pack.facts[0].statement = " ";
    expect(hasValidPostEvidence(pack)).toBe(false);
  });

  it("allows user-confirmed facts without external URLs", () => {
    expect(hasValidPostEvidence(base)).toBe(true);
  });
});
