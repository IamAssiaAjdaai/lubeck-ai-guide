import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ connection: async () => undefined }));

const { getSnapshot } = vi.hoisted(() => ({ getSnapshot: vi.fn() }));

vi.mock("@/lib/content/publicRepository.server", () => ({ getPublicCitySnapshot: getSnapshot }));
vi.mock("@/lib/content/source", () => ({ getContentSource: () => "code" }));
vi.mock("@/data/cityAvailability", () => ({
  cityLaunches: {
    lubeck: { status: "available", name: "Lübeck" },
    bremen: { status: "coming_soon", name: "Bremen" },
    hamburg: { status: "unpublished", name: "Hamburg" },
  },
}));

import sitemap from "@/app/sitemap";

const snapshot = {
  city: { slug: "lubeck", content: { en: { name: "Lübeck" }, de: { name: "Lübeck" } } },
  places: [
    { slug: "holstentor", content: { en: { name: "Holstentor" }, de: { name: "Holstentor" } } },
    { slug: "marienkirche", content: { en: { name: "St. Mary's" } } },
  ],
};

describe("sitemap city pages", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getSnapshot.mockResolvedValue(snapshot);
  });

  it("lists launched cities and their places once per language that has content", async () => {
    const urls = (await sitemap()).map((route) => route.url);
    expect(urls).toEqual(expect.arrayContaining([
      "https://getcitywalk.com/en/lubeck",
      "https://getcitywalk.com/de/lubeck",
      "https://getcitywalk.com/en/lubeck/holstentor",
      "https://getcitywalk.com/de/lubeck/holstentor",
      "https://getcitywalk.com/en/lubeck/marienkirche",
    ]));
    // No fallback copy for a language without its own content.
    expect(urls).not.toContain("https://getcitywalk.com/de/lubeck/marienkirche");
  });

  it("adds hreflang alternates for the languages that exist", async () => {
    const route = (await sitemap()).find((entry) => entry.url === "https://getcitywalk.com/en/lubeck/holstentor");
    expect(route?.alternates?.languages).toEqual({
      en: "https://getcitywalk.com/en/lubeck/holstentor",
      de: "https://getcitywalk.com/de/lubeck/holstentor",
    });
  });

  it("never asks for coming-soon or unpublished cities", async () => {
    await sitemap();
    expect(getSnapshot.mock.calls.map(([slug]) => slug)).toEqual(["lubeck"]);
  });

  it("keeps the rest of the sitemap when city content fails to load", async () => {
    getSnapshot.mockRejectedValue(new Error("database unavailable"));
    const urls = (await sitemap()).map((route) => route.url);
    expect(urls).toContain("https://getcitywalk.com");
    expect(urls.some((url) => url.includes("/lubeck"))).toBe(false);
  });
});
