import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const auth = vi.hoisted(() => ({ getAuth: vi.fn(() => { throw new Error("Disabled Guide must not reach auth or providers"); }) }));
vi.mock("@/lib/auth/server", () => auth);
import { POST } from "@/app/api/guide/route";
import { GET } from "@/app/api/guide/eligibility/route";

describe("release-default native AI approval gate", () => {
  it("native source uses the shared Guide endpoints", () => {
    const source = readFileSync("mobile/src/lib/api/client.ts", "utf8");
    expect(source).toContain('fetchAuthenticated("/api/guide"');
    expect(source).toContain('/api/guide/eligibility?citySlug=');
  });
  it("requires explicit approvals even for native-origin requests", async () => {
    const eligibility = await GET(new Request("http://127.0.0.1/api/guide/eligibility?citySlug=lubeck&placeSlug=holstentor"));
    expect(await eligibility.json()).toEqual({ eligible: false });
    const response = await POST(new Request("http://127.0.0.1/api/guide", {
      method: "POST",
      headers: { Origin: "citywalk://", Cookie: "synthetic-session", "X-Citywalk-Account": "synthetic-owner", "Content-Type": "application/json" },
      body: JSON.stringify({ citySlug: "lubeck", placeSlug: "holstentor", locale: "en", question: "Synthetic question" }),
    }));
    expect(response.status).toBe(503);
    expect(auth.getAuth).not.toHaveBeenCalled();
  });
});
