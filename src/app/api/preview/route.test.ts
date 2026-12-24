import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ loadPhonePreview: vi.fn() }));
vi.mock("@/lib/admin/preview/phonePreview.server", () => ({ loadPhonePreview: mocks.loadPhonePreview }));

import { POST } from "@/app/api/preview/route";

const post = (body: string) => POST(new Request("https://citywalk.example/api/preview", { method: "POST", body }));
const preview = { kind: "place", cityName: "Lübeck", status: "draft", title: "Holstentor", shortDescription: null, sections: [], stops: [] };

beforeEach(() => { mocks.loadPhonePreview.mockReset(); });

describe("POST /api/preview (#535)", () => {
  it("returns the verified draft without caching", async () => {
    mocks.loadPhonePreview.mockResolvedValue(preview);
    const response = await post(JSON.stringify({ token: "a.b" }));
    expect(mocks.loadPhonePreview).toHaveBeenCalledWith("a.b");
    expect(await response.json()).toEqual({ preview });
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it("answers 410 for an expired or forged token", async () => {
    mocks.loadPhonePreview.mockResolvedValue(null);
    expect((await post(JSON.stringify({ token: "a.b" }))).status).toBe(410);
  });

  it.each(["", "null", "{}", '{"token":7}'])("rejects the body %j before verifying", async (body) => {
    expect((await post(body)).status).toBe(400);
    expect(mocks.loadPhonePreview).not.toHaveBeenCalled();
  });

  it("hides internal errors", async () => {
    mocks.loadPhonePreview.mockRejectedValue(new Error("db secret a.b"));
    const response = await post(JSON.stringify({ token: "a.b" }));
    expect(response.status).toBe(503);
    expect(await response.text()).not.toMatch(/secret|a\.b/);
  });
});
