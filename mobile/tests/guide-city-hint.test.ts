import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { guideCityHintCopy } from "../src/lib/guideCityHintCopy";

const screen = readFileSync(resolve(__dirname, "../src/app/city/[citySlug]/guide/[placeSlug].tsx"), "utf8");

describe("city-wide Guide hint", () => {
  it("has a hint in all seven languages", () => {
    for (const locale of ["en", "de", "es", "nl", "da", "sv", "ar"] as const) {
      expect(guideCityHintCopy[locale].length).toBeGreaterThan(20);
    }
  });

  it("is shown only on the city-wide Guide, for answers without sources", () => {
    expect(screen).toContain("cityHint={placeSlug ? undefined : guideCityHintCopy[locale]}");
    expect(screen).toContain('cityHint && !isUser && message.kind !== "error" && !message.sources?.length');
  });
});
