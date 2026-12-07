import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getCityGuideEligibility: vi.fn(),
  getGuideEligibility: vi.fn(),
}));

vi.mock("@/lib/guideEligibility.server", () => mocks);

import { GET } from "@/app/api/guide/eligibility/route";

const request = (query: string) => new Request(
  `https://citywalk.example/api/guide/eligibility${query}`,
);

describe("GET /api/guide/eligibility", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getCityGuideEligibility.mockResolvedValue(true);
    mocks.getGuideEligibility.mockResolvedValue(true);
  });

  it("supports city-scope eligibility without a placeSlug", async () => {
    const response = await GET(request("?citySlug=lubeck&scope=city"));

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    await expect(response.json()).resolves.toEqual({ eligible: true });
    expect(mocks.getCityGuideEligibility).toHaveBeenCalledWith({ citySlug: "lubeck" });
    expect(mocks.getGuideEligibility).not.toHaveBeenCalled();
  });

  it("supports explicit place scope", async () => {
    const response = await GET(request("?citySlug=lubeck&scope=place&placeSlug=holstentor"));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ eligible: true });
    expect(mocks.getGuideEligibility).toHaveBeenCalledWith({
      citySlug: "lubeck", placeSlug: "holstentor",
    });
    expect(mocks.getCityGuideEligibility).not.toHaveBeenCalled();
  });

  it("preserves legacy place requests without a scope", async () => {
    const response = await GET(request("?citySlug=lubeck&placeSlug=holstentor"));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ eligible: true });
    expect(mocks.getGuideEligibility).toHaveBeenCalledWith({
      citySlug: "lubeck", placeSlug: "holstentor",
    });
  });

  it.each([
    ["missing citySlug", "?scope=city"],
    ["invalid citySlug", "?citySlug=../lubeck&scope=city"],
    ["invalid scope", "?citySlug=lubeck&scope=nearby"],
    ["empty scope", "?citySlug=lubeck&scope="],
    ["missing placeSlug for place scope", "?citySlug=lubeck&scope=place"],
    ["malformed placeSlug", "?citySlug=lubeck&scope=place&placeSlug=../gate"],
    ["placeSlug supplied for city scope", "?citySlug=lubeck&scope=city&placeSlug="],
    ["duplicate scope", "?citySlug=lubeck&scope=city&scope=place"],
  ])("rejects %s", async (_name, query) => {
    const response = await GET(request(query));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "Valid city and place slugs are required.",
    });
    expect(mocks.getCityGuideEligibility).not.toHaveBeenCalled();
    expect(mocks.getGuideEligibility).not.toHaveBeenCalled();
  });

  it.each([
    ["legacy place", "?citySlug=lubeck&placeSlug=holstentor"],
    ["explicit place", "?citySlug=lubeck&scope=place&placeSlug=holstentor"],
  ])("marks %s responses private and uncacheable", async (_name, query) => {
    mocks.getGuideEligibility.mockResolvedValue(false);
    const response = await GET(request(query));

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  });

  it.each([
    ["a non-empty placeSlug on city scope", "?citySlug=lubeck&scope=city&placeSlug=holstentor"],
    ["a differently cased scope key", "?citySlug=lubeck&Scope=city"],
    ["a differently cased scope value", "?citySlug=lubeck&scope=CITY"],
    ["an uppercase citySlug", "?citySlug=Lubeck&scope=city"],
    ["a repeated city scope", "?citySlug=lubeck&scope=city&scope=city"],
    ["a trailing-hyphen placeSlug", "?citySlug=lubeck&placeSlug=holstentor-"],
    ["no parameters", ""],
  ])("rejects %s", async (_name, query) => {
    const response = await GET(request(query));

    expect(response.status).toBe(400);
    expect(mocks.getCityGuideEligibility).not.toHaveBeenCalled();
    expect(mocks.getGuideEligibility).not.toHaveBeenCalled();
  });

  it("ignores unrelated query parameters", async () => {
    const response = await GET(request("?citySlug=lubeck&scope=city&locale=de&visitorId=abc"));

    expect(response.status).toBe(200);
    expect(mocks.getCityGuideEligibility).toHaveBeenCalledWith({ citySlug: "lubeck" });
  });

  it("returns an ineligible result for a syntactically valid unknown city", async () => {
    mocks.getCityGuideEligibility.mockResolvedValue(false);
    const response = await GET(request("?citySlug=unknown-city&scope=city"));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ eligible: false });
    expect(mocks.getCityGuideEligibility).toHaveBeenCalledWith({ citySlug: "unknown-city" });
  });

  it("returns an ineligible result for a syntactically valid unknown place", async () => {
    mocks.getGuideEligibility.mockResolvedValue(false);
    const response = await GET(request("?citySlug=lubeck&scope=place&placeSlug=unknown-place"));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ eligible: false });
    expect(mocks.getGuideEligibility).toHaveBeenCalledWith({
      citySlug: "lubeck", placeSlug: "unknown-place",
    });
  });
});
