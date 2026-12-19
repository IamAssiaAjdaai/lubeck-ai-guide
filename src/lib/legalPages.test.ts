import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => { vi.doUnmock("@/lib/germanLegalRelease"); vi.resetModules(); });

describe("German legal page release", () => {
  it("keeps the unreviewed German pages hidden", async () => {
    const { GERMAN_LEGAL_PAGES_PUBLISHED } = await import("@/lib/germanLegalRelease");
    expect(GERMAN_LEGAL_PAGES_PUBLISHED).toBe(false);
    const legal = await import("@/lib/legalPages");
    expect(legal.legalPagePath("imprint", "de")).toBe("/imprint");
    expect(legal.legalLinkLabel("Impressum", "de")).toBe("Impressum (Englisch)");
    expect(legal.legalLinkLabel("Imprint", "en")).toBe("Imprint");
    expect(legal.unreleasedLegalRedirect("/agb")).toBe("/terms");
    expect(legal.unreleasedLegalRedirect("/terms")).toBeUndefined();
  });

  it("uses the German pages once they are released", async () => {
    vi.resetModules();
    vi.doMock("@/lib/germanLegalRelease", () => ({ GERMAN_LEGAL_PAGES_PUBLISHED: true }));
    const legal = await import("@/lib/legalPages");
    expect(legal.legalPagePath("imprint", "de")).toBe("/impressum");
    expect(legal.legalLinkLabel("Impressum", "de")).toBe("Impressum");
    expect(legal.unreleasedLegalRedirect("/agb")).toBeUndefined();
  });
});
