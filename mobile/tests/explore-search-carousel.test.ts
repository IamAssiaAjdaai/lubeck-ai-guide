import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const hub = readFileSync(new URL("../src/app/city/[citySlug]/index.tsx", import.meta.url), "utf8");

describe("Explore search pill and walk carousel", () => {
  it("has a search pill in all seven languages that opens the places list", () => {
    expect(hub).toContain('testID="city-hub-search-pill"');
    for (const word of ["Was möchtest du sehen?", "What do you want to see?", "Hvad vil du se?", "¿Qué quieres ver?", "Wat wil je zien?", "Vad vill du se?", "ماذا تريد أن ترى؟"])
      expect(hub).toContain(word);
    expect(hub).toContain("scrollToOffset({ offset: placesOffset.current");
  });
  it("slides suggested walks sideways, and stacks them for larger text", () => {
    expect(hub).toContain('testID="city-hub-tour-carousel"');
    expect(hub).toContain("textLayout.expanded ? suggestedTours.map");
  });
});

describe("Explore round shortcuts", () => {
  it("shows round shortcuts at normal text size and the card shortcuts for larger text", () => {
    expect(hub).toContain('testID="city-hub-round-shortcuts"');
    expect(hub).toContain("{textLayout.expanded ? null : (");
    expect(hub).toContain("{textLayout.expanded ? <View testID=\"city-hub-quick-actions\"");
  });
});
