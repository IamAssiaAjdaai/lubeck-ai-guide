import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(), resolveCitywalkPaidAccess: vi.fn(), getPublicCitySnapshot: vi.fn(), getPremiumPlaceAudio: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/server", () => ({ getAuth: () => ({ api: mocks }) }));
vi.mock("@/lib/commerce/premiumAccess.server", () => mocks);
vi.mock("@/lib/commerce/premiumMedia.server", () => mocks);
vi.mock("@/lib/content/publicRepository.server", () => mocks);

import { GET as audio } from "@/app/api/commerce/city-pass/[citySlug]/audio/[placeSlug]/route";
import { GET as walk } from "@/app/api/commerce/city-pass/[citySlug]/walks/[tourSlug]/route";

const stops = [{ placeSlug: "holstentor", position: 1 }];
const readWalk = (tourSlug = "gaenge") => walk(new Request("https://citywalk.example/x"),
  { params: Promise.resolve({ citySlug: "lubeck", tourSlug }) });
const readAudio = (locale: string) => audio(new Request(`https://citywalk.example/x?locale=${locale}`),
  { params: Promise.resolve({ citySlug: "lubeck", placeSlug: "holstentor" }) });

describe("City Pass content API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSession.mockResolvedValue({ user: { id: "u1" } });
    mocks.resolveCitywalkPaidAccess.mockResolvedValue({ tier: "city_pass" });
    mocks.getPublicCitySnapshot.mockResolvedValue({ tours: [{ slug: "gaenge", stops, requiresCityPass: true }] });
    mocks.getPremiumPlaceAudio.mockResolvedValue({ assetKey: "k", src: "/api/commerce/media/k", locale: "de", durationSeconds: 60 });
  });

  it("gives a pass holder the stops and the audio, never cached", async () => {
    const response = await readWalk();
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    await expect(response.json()).resolves.toEqual({ citySlug: "lubeck", slug: "gaenge", stops });
    await expect((await readAudio("de")).json()).resolves.toEqual({ url: "/api/commerce/media/k", locale: "de", durationSeconds: 60 });
    expect(mocks.resolveCitywalkPaidAccess).toHaveBeenCalledWith({ userId: "u1", citySlug: "lubeck" });
  });

  it.each([null, { user: { id: "u1" } }])("refuses guests and accounts without a pass before reading content", async (session) => {
    mocks.getSession.mockResolvedValue(session);
    mocks.resolveCitywalkPaidAccess.mockResolvedValue({ tier: "free" });
    expect((await readWalk()).status).toBe(403);
    expect((await readAudio("de")).status).toBe(403);
    expect(mocks.getPublicCitySnapshot).not.toHaveBeenCalled();
    expect(mocks.getPremiumPlaceAudio).not.toHaveBeenCalled();
  });

  it("fails closed", async () => {
    expect((await readWalk("unknown")).status).toBe(404);
    expect((await readAudio("xx")).status).toBe(400);
    mocks.resolveCitywalkPaidAccess.mockRejectedValue(new Error("db"));
    expect((await readWalk()).status).toBe(503);
  });
});
