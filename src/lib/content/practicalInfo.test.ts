import { describe, expect, it } from "vitest";

import { formatOpeningHours, parseOpeningHours, PracticalInfoError, validatePracticalInfo, validatePracticalKind } from "@/lib/content/practicalInfo";

describe("opening hours", () => {
  it("parses day ranges and split days, and formats them back", () => {
    const ranges = parseOpeningHours("Mon-Fri 10:00-18:00\nSat 10:00-13:00, 14:00-17:00");
    expect(ranges).toHaveLength(7);
    expect(ranges[0]).toEqual({ day: "mon", opens: "10:00", closes: "18:00" });
    expect(formatOpeningHours(ranges)).toBe("Mon-Fri 10:00-18:00\nSat 10:00-13:00, 14:00-17:00");
  });

  it.each(["Monday 10-18", "Mon 18:00-10:00", "Fri-Mon 10:00-12:00", "Mon 25:00-26:00"])("rejects %s", (line) => {
    expect(() => parseOpeningHours(line)).toThrow(PracticalInfoError);
  });
});

describe("validatePracticalInfo", () => {
  it("keeps only filled, trimmed fields", () => {
    expect(validatePracticalInfo({ address: " Holstentorplatz, 23552 Lübeck ", phone: "", website: "https://museum-holstentor.de" })).toEqual({
      address: "Holstentorplatz, 23552 Lübeck",
      website: "https://museum-holstentor.de",
    });
    expect(validatePracticalInfo({})).toBeUndefined();
  });

  it("rejects unsafe links and odd phone numbers", () => {
    expect(() => validatePracticalInfo({ website: "javascript:alert(1)" })).toThrow(/HTTP/);
    expect(() => validatePracticalInfo({ phone: "call me" })).toThrow(/phone/);
  });

  it("validates the practical kind", () => {
    expect(validatePracticalKind("atm")).toBe("atm");
    expect(validatePracticalKind("")).toBeUndefined();
    expect(() => validatePracticalKind("casino")).toThrow(PracticalInfoError);
  });
});
