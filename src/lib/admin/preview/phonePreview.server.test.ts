import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({
  getCmsPlace: vi.fn(),
  getCmsTour: vi.fn(),
  getCmsCity: vi.fn(),
  getAuthorizedPlace: vi.fn(),
  getAuthorizedTour: vi.fn(),
  getAuthorizedCity: vi.fn(),
}));
vi.mock("@/lib/admin/content/repository.server", () => ({ getCmsPlace: mocks.getCmsPlace, getCmsTour: mocks.getCmsTour, getCmsCity: mocks.getCmsCity }));
vi.mock("@/lib/admin/content/service.server", () => ({ getAuthorizedPlace: mocks.getAuthorizedPlace, getAuthorizedTour: mocks.getAuthorizedTour, getAuthorizedCity: mocks.getAuthorizedCity }));

import { issuePhonePreview, loadPhonePreview } from "@/lib/admin/preview/phonePreview.server";

const place = {
  id: 7,
  slug: "holstentor",
  publicationStatus: "draft",
  city: { name: "Lübeck", createdByUserId: "staff-1" },
  createdByUserId: "staff-1",
  updatedByUserId: "staff-2",
  sourceLinks: [{ url: "https://internal.example" }],
  workflowEvents: [{ actorUserId: "staff-2" }],
  localizations: [{ locale: "en", name: "Holstentor", shortDescription: "City gate", description: "Built in 1478.", story: null, visitNotes: null, updatedByUserId: "staff-2" }],
};

beforeEach(() => {
  vi.stubEnv("BETTER_AUTH_SECRET", "s".repeat(40));
  vi.stubEnv("BETTER_AUTH_URL", "https://admin.citywalk.test");
  mocks.getCmsPlace.mockResolvedValue(place);
  mocks.getAuthorizedPlace.mockResolvedValue(place);
});

describe("phone preview", () => {
  it("authorizes first, then encodes only the short-lived preview URL", async () => {
    const preview = await issuePhonePreview("place", 7);
    expect(mocks.getAuthorizedPlace).toHaveBeenCalledWith(7);
    expect(preview.url).toMatch(/^https:\/\/admin\.citywalk\.test\/preview\/[\w-]+\.[\w-]+$/);
    expect(preview.svg).toMatch(/^<svg/);
    expect(preview.url).not.toContain("s".repeat(40));
  });

  it("refuses to issue when authorization fails", async () => {
    mocks.getAuthorizedPlace.mockRejectedValueOnce(new Error("FORBIDDEN"));
    await expect(issuePhonePreview("place", 7)).rejects.toThrow("FORBIDDEN");
  });

  it("returns content only, without staff metadata", async () => {
    const { url } = await issuePhonePreview("place", 7);
    const content = await loadPhonePreview(url.split("/preview/")[1]!);
    expect(content).toEqual({
      kind: "place",
      cityName: "Lübeck",
      status: "draft",
      title: "Holstentor",
      shortDescription: "City gate",
      sections: [{ heading: "About", body: "Built in 1478." }],
      stops: [],
    });
    expect(JSON.stringify(content)).not.toMatch(/staff-|internal\.example|UserId/);
  });

  it("returns nothing for forged or garbage tokens", async () => {
    mocks.getCmsPlace.mockClear();
    expect(await loadPhonePreview("abc.def")).toBeNull();
    expect(await loadPhonePreview("")).toBeNull();
    expect(mocks.getCmsPlace).not.toHaveBeenCalled();
  });
});
