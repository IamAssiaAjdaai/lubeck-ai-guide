import { describe, expect, it } from "vitest";

import { ProblemReportError, sanitizeReportPage, validateReportMessage } from "@/lib/admin/support/problemReport";

describe("sanitizeReportPage", () => {
  it("keeps the admin path and harmless filters only", () => {
    expect(sanitizeReportPage("/admin/places?city=1&status=draft&token=abc&code=123&email=a@b.c")).toBe("/admin/places?city=1&status=draft");
    expect(sanitizeReportPage("/admin/tours/4?saved=1")).toBe("/admin/tours/4");
    expect(sanitizeReportPage("http://localhost:3000/admin/tours/4")).toBe("/admin");
  });

  it("drops secrets hiding in allowed keys and anything outside Admin", () => {
    expect(sanitizeReportPage("/admin/search?q=someone@example.com")).toBe("/admin/search");
    expect(sanitizeReportPage("/preview/abc.def")).toBe("/admin");
    expect(sanitizeReportPage("https://evil.example/admin")).toBe("/admin");
    expect(sanitizeReportPage("/administrator")).toBe("/admin");
    expect(sanitizeReportPage(42)).toBe("/admin");
  });

  it("keeps non-ASCII search words", () => {
    expect(sanitizeReportPage("/admin/search?q=Lübeck")).toBe("/admin/search?q=L%C3%BCbeck");
  });
});

describe("validateReportMessage", () => {
  it("trims and limits the message", () => {
    expect(validateReportMessage("  The map is blank \r\n")).toBe("The map is blank");
    expect(() => validateReportMessage("   ")).toThrow(ProblemReportError);
    expect(() => validateReportMessage("x".repeat(2_001))).toThrow(/2000/);
  });
});
