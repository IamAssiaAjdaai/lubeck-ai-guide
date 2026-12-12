import { describe, expect, it } from "vitest";
import { matchesPostCopy } from "./pack-copy";

describe("campaign excerpts", () => {
  it.each(["\n\n", "\r\n\r\n", "\\n\\n"])("accepts matching boundaries separated by %j", separator => {
    expect(matchesPostCopy(["Einstieg", "Inhalt", "Kontakt"].join(separator), "Einstieg", "Kontakt"))
      .toEqual({ hook: true, cta: true });
  });

  it("does not promote text found in the middle or infer excerpts from a single paragraph", () => {
    expect(matchesPostCopy("Neuer Einstieg\n\nEinstieg und Kontakt\n\nNeue Frage", "Einstieg", "Kontakt"))
      .toEqual({ hook: false, cta: false });
    expect(matchesPostCopy("Kontakt", "Kontakt", "Kontakt"))
      .toEqual({ hook: false, cta: false });
  });
});
