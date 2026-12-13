import { describe, expect, it } from "vitest";

import { localeProgress, matchesListQuery, missingReadiness, readinessScore, statusTone } from "@/lib/admin/listing";

describe("statusTone", () => {
  it.each([
    ["published", "success"], ["approved", "success"],
    ["draft", "warning"], ["in_review", "warning"], ["pending_review", "warning"], ["uploading", "warning"],
    ["archived", "danger"], ["rejected", "danger"], ["something", "neutral"],
  ])("%s → %s", (status, tone) => expect(statusTone(status)).toBe(tone));
});

describe("readiness", () => {
  it("scores and lists what is missing", () => {
    const readiness = { image: true, source: false, visitInfo: false };
    expect(readinessScore(readiness)).toBe(1);
    expect(missingReadiness(readiness)).toEqual(["source", "visit info"]);
    expect(missingReadiness({ image: true, source: true, visitInfo: true })).toEqual([]);
  });
});

describe("localeProgress", () => {
  it("caps at the city total and falls back to a count", () => {
    expect(localeProgress(2, 27)).toBe("2/27");
    expect(localeProgress(5, 3)).toBe("3/3");
    expect(localeProgress(1, 0)).toBe("1");
  });
});

describe("matchesListQuery", () => {
  it("matches any value case-insensitively and passes empty queries", () => {
    expect(matchesListQuery("DOM", ["luebecker-dom"])).toBe(true);
    expect(matchesListQuery("x", ["abc", null])).toBe(false);
    expect(matchesListQuery("  ", ["abc"])).toBe(true);
  });
});
