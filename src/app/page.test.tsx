import { getLubeckEditorial } from "@/data/lubeckEditorial";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  connection: vi.fn(),
  getContentSource: vi.fn(),
  getPublicCitySummaries: vi.fn(),
}));

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: () => ({ value: "en" }),
  })),
}));
vi.mock("next/server", () => ({ connection: mocks.connection }));
vi.mock("@/lib/content/source", () => ({
  getContentSource: mocks.getContentSource,
}));
vi.mock("@/lib/content/publicRepository.server", () => ({
  getPublicCitySummaries: mocks.getPublicCitySummaries,
  resolvePublicLocalization: <T,>(content: Record<string, T>, requestedLocale: string) => {
    const resolvedLocale = content[requestedLocale] ? requestedLocale : "en";
    const resolved = content[resolvedLocale];
    return resolved
      ? { requestedLocale, resolvedLocale, didFallback: resolvedLocale !== requestedLocale, content: resolved }
      : undefined;
  },
}));
vi.mock("@/components/LanguageSelector", () => ({
  default: () => <div data-testid="language-selector" />,
}));
vi.mock("next/image", () => ({ default: ({src, alt}: {src:string;alt:string}) => <span data-image={src} role="img" aria-label={alt}/> }));

import HomePage, { metadata as homeMetadata } from "@/app/page";
import LandingNextPreviewPage, { metadata as previewMetadata } from "@/app/landing-next-preview/page";
import ExplorePage from "@/app/explore/page";
import { cities } from "@/data/cities";
import { getTranslations, locales } from "@/lib/i18n";
import type { PublicMedia } from "@/lib/media/types";

const cardMedia: PublicMedia = { assetKey: "card", kind: "image", purpose: "card", url: "/api/media/card", mimeType: "image/jpeg" };
const heroMedia: PublicMedia = { assetKey: "hero", kind: "image", purpose: "hero", url: "/api/media/hero", mimeType: "image/jpeg" };

describe("Homepage cutover", () => {
  afterEach(cleanup);

  it("shares the approved component with the noindex preview", () => {
    expect(HomePage().type).toBe(LandingNextPreviewPage().type);
    expect(HomePage().props).toEqual(LandingNextPreviewPage().props);
    expect(previewMetadata.robots).toEqual({ index: false, follow: false });
    expect(previewMetadata.alternates).toEqual({ canonical: "https://getcitywalk.com/" });
  });

  it("renders the reviewed CITYWALK landing at root with indexable metadata", () => {
    render(<HomePage />);
    const heading = screen.getByRole("heading", { level: 1 });
    expect(heading.textContent).toBe("Make every city your own.");
    expect(document.querySelectorAll("main > section")).toHaveLength(9);
    expect(screen.getByRole("link", { name: "Start exploring" }).getAttribute("href")).toBe("/explore");
    expect(screen.getByRole("link", { name: /^Explore cities$/ }).getAttribute("href")).toBe("/explore");
    expect(document.querySelectorAll('a[href*="apps.apple.com"],a[href*="play.google.com"]')).toHaveLength(0);
    expect(homeMetadata.robots).toEqual({ index: true, follow: true });
  });
});

describe("Explore available cities", () => {
  beforeEach(() => {
    mocks.connection.mockResolvedValue(undefined);
    mocks.getContentSource.mockReturnValue("database");
    mocks.getPublicCitySummaries.mockResolvedValue([summary([])]);
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("prefers approved city card media over hero media", async () => {
    mocks.getPublicCitySummaries.mockResolvedValue([summary([heroMedia, cardMedia])]);
    await renderExplore();
    expect(featuredImage()).toBe(cardMedia.url);
  });

  it("uses approved hero media when card media is absent", async () => {
    mocks.getPublicCitySummaries.mockResolvedValue([summary([heroMedia])]);
    await renderExplore();
    expect(featuredImage()).toBe(heroMedia.url);
  });

  it("keeps the legacy image when the public city has no eligible CMS media", async () => {
    await renderExplore();
    expect(featuredImage()).toBe(cities.lubeck.heroImage);
  });

  it.each(["pending", "rejected", "archived", "unpublished", "unattached"])(
    "keeps the legacy image when %s media is excluded from the public summaries",
    async () => {
      await renderExplore();
      expect(featuredImage()).toBe(cities.lubeck.heroImage);
    },
  );

  it("keeps code-source behavior static even if an invalid caller supplies CMS media", async () => {
    mocks.getContentSource.mockReturnValue("code");
    mocks.getPublicCitySummaries.mockResolvedValue([summary([cardMedia])]);
    await renderExplore();
    expect(featuredImage()).toBe(cities.lubeck.heroImage);
    expect(mocks.connection).not.toHaveBeenCalled();
    expect(mocks.getPublicCitySummaries).toHaveBeenCalledWith("code");
  });

  it("opts into request-time rendering for database and auto content", async () => {
    for (const source of ["database", "auto"] as const) {
      mocks.getContentSource.mockReturnValue(source);
      await renderExplore();
      expect(mocks.connection).toHaveBeenCalledTimes(1);
      cleanup();
      mocks.connection.mockClear();
    }
  });

  it("offers optional location, search, and non-navigable upcoming cities", async () => {
    await renderExplore();
    expect(screen.getByRole("button", { name: "Use my location" })).not.toBeNull();
    expect(screen.getByRole("searchbox", { name: "Search city" })).not.toBeNull();
    expect(screen.getByRole("heading", { name: "Available cities" })).not.toBeNull();
    // Upcoming cities follow the shared rollout list shipped in the store build (#496).
    expect(screen.getByRole("heading", { name: "Regensburg" }).closest("a")).toBeNull();
    expect(screen.getByRole("heading", { name: "Bremen" }).closest("a")).toBeNull();
    expect(screen.queryByRole("heading", { name: "Hamburg" })).toBeNull();
  });

  it("links the cityless Explore tab to the available cities section of the Explore page", async () => {
    await renderExplore();
    const link = screen.getByRole("navigation", { name: "CITYWALK" }).querySelector('a[href^="/explore"]');
    const [path, anchor] = link?.getAttribute("href")?.split("#") ?? [];
    expect(path).toBe("/explore");
    expect(anchor).toBe("available-cities");
    expect(document.getElementById(anchor!)?.contains(screen.getByRole("heading", { name: "Available cities" }))).toBe(true);
  });

  it("renders Lübeck as the currently published available city", async () => {
    await renderExplore();
    expect(screen.getByRole("heading", { name: "Lübeck" })).not.toBeNull();
    expect(screen.getByTestId("available-city-lubeck").getAttribute("href")).toBe("/en/lubeck");
  });

  it("renders multiple published cities through the same card model", async () => {
    mocks.getPublicCitySummaries.mockResolvedValue([
      summary([], "lubeck", "Lübeck"),
      summary([], "ghent", "Ghent", "A published city description."),
    ]);
    await renderExplore();

    expect(screen.getAllByTestId(/^available-city-/)).toHaveLength(2);
    expect(screen.getByTestId("available-city-lubeck")).not.toBeNull();
    expect(screen.getByTestId("available-city-ghent")).not.toBeNull();
    expect(screen.getByText("A published city description.")).not.toBeNull();
  });

  it("does not fabricate missing descriptions or show fake Coming Soon cities", async () => {
    mocks.getPublicCitySummaries.mockResolvedValue([summary([], "ghent", "Ghent", "")]);
    await renderExplore();

    expect(screen.queryByText(/Barcelona|Amsterdam|Paris/)).toBeNull();
    expect(screen.queryByText(getLubeckEditorial("en")["home.featuredCityDescription"])).toBeNull();
  });

  it("defines discovery copy for every supported locale", () => {
    for (const locale of locales) {
      const home = getTranslations(locale).home;
      expect(home.discoverCity.trim()).not.toBe("");
      expect(home.availableCities.trim()).not.toBe("");
      expect(home.exploreCity).toContain("{city}");
    }
  });
});

async function renderExplore() {
  render(await ExplorePage());
}

function featuredImage(): string | null {
  return screen.getByTestId("available-city-lubeck").querySelector("[data-image]")!.getAttribute("data-image");
}

function summary(media: readonly PublicMedia[], slug = "lubeck", name = "Lübeck", shortDescription = "Published city description.") {
  return {
    city: { slug, content: { en: { name, ...(shortDescription ? { shortDescription } : {}) } } },
    media,
  };
}
