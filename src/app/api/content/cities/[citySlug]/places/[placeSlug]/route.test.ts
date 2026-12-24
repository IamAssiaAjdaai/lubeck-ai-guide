import { PublicContentNotFoundError } from "@/lib/content/errors";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getPublicCitySnapshot: vi.fn(),
  getWalkVerifiedSources: vi.fn().mockResolvedValue([]),
  toLocalizedPublicPlaceResponse: vi.fn(),
  getPremiumPlaceAudio: vi.fn(),
}));

vi.mock("@/lib/walk/verifiedSources.server", () => mocks);
vi.mock("@/lib/commerce/premiumMedia.server", () => mocks);
vi.mock("server-only", () => ({}));
vi.mock("@/lib/content/publicRepository.server", () => mocks);

import { GET } from "@/app/api/content/cities/[citySlug]/places/[placeSlug]/route";

describe("public place detail API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getWalkVerifiedSources.mockResolvedValue([]);
    mocks.getPublicCitySnapshot.mockResolvedValue({ city: { slug: "lubeck" } });
    mocks.toLocalizedPublicPlaceResponse.mockReturnValue({
      city: { slug: "lubeck", content: { name: "Lübeck" }, media: [] },
      place: {
        slug: "holstentor",
        content: { name: "Holstentor", story: "Full detail fetched on demand." },
        media: [],
      },
    });
  });

  it("returns one published place with detail fields and cache metadata", async () => {
    const response = await GET(
      new Request("https://citywalk.example/api/content/cities/lubeck/places/holstentor?locale=de"),
      { params: Promise.resolve({ citySlug: "lubeck", placeSlug: "holstentor" }) },
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toContain("s-maxage=60");
    await expect(response.json()).resolves.toMatchObject({
      place: { slug: "holstentor", content: { story: "Full detail fetched on demand." } },
    });
    expect(mocks.toLocalizedPublicPlaceResponse).toHaveBeenCalledWith(
      expect.anything(),
      "holstentor",
      "de",
    );
  });

  it("says that City Pass audio exists without naming the file", async () => {
    vi.stubEnv("CITYWALK_CONTENT_SOURCE", "database");
    mocks.getPremiumPlaceAudio.mockResolvedValueOnce({ assetKey: "secret-key", src: "/api/commerce/media/secret-key", locale: "de" });
    const response = await GET(new Request("https://citywalk.example/api/content/cities/lubeck/places/holstentor?locale=de"), { params: Promise.resolve({ citySlug: "lubeck", placeSlug: "holstentor" }) });
    vi.unstubAllEnvs();
    const body = await response.json();
    expect(body.place.cityPassAudio).toBe(true);
    expect(JSON.stringify(body)).not.toContain("secret-key");
  });

  it("returns verified sources only after resolving the published place", async () => {
    const sources = [{ label: "Official museum", url: "https://museum.example/", verifiedAt: "2026-09-24", type: "official" }];
    mocks.getWalkVerifiedSources.mockResolvedValueOnce(sources);
    const response = await GET(new Request("https://citywalk.example/api/content/cities/lubeck/places/holstentor"), { params: Promise.resolve({ citySlug: "lubeck", placeSlug: "holstentor" }) });
    expect((await response.json()).verifiedSources).toEqual(sources);
    expect(mocks.getWalkVerifiedSources).toHaveBeenCalledWith("lubeck", "holstentor", expect.any(String));
  });

  it("fails closed without leaking unavailable place details", async () => {
    mocks.toLocalizedPublicPlaceResponse.mockImplementationOnce(() => {
      throw new PublicContentNotFoundError("working revision must stay private");
    });
    const response = await GET(
      new Request("https://citywalk.example/api/content/cities/lubeck/places/draft?locale=en"),
      { params: Promise.resolve({ citySlug: "lubeck", placeSlug: "draft" }) },
    );

    expect(response.status).toBe(404);
    expect(mocks.getWalkVerifiedSources).not.toHaveBeenCalled();
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    await expect(response.json()).resolves.toEqual({ error: "Published place not found." });
  });
  it("returns a non-cacheable 503 for infrastructure failures without substituting content", async () => {
    mocks.getPublicCitySnapshot.mockRejectedValueOnce(new Error("private database credentials"));
    const response = await GET(
      new Request("https://citywalk.example/api/content/cities/lubeck/places/holstentor"),
      { params: Promise.resolve({ citySlug: "lubeck", placeSlug: "holstentor" }) },
    );
    expect(response.status).toBe(503);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    await expect(response.json()).resolves.toEqual({ error: "Content is temporarily unavailable." });
  });

});
