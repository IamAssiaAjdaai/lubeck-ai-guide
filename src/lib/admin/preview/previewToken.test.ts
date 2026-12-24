import { describe, expect, it } from "vitest";

import { createPreviewToken, derivePreviewKey, PREVIEW_TTL_SECONDS, verifyPreviewToken } from "@/lib/admin/preview/previewToken";

const key = derivePreviewKey("x".repeat(40));
const now = 1_800_000_000;

describe("preview tokens", () => {
  it("round-trips one entity until it expires", () => {
    const token = createPreviewToken(key, "place", 7, now);
    expect(verifyPreviewToken(key, token, now + 60)).toEqual({ entity: "place", id: 7, expiresAt: now + PREVIEW_TTL_SECONDS });
    expect(verifyPreviewToken(key, token, now + PREVIEW_TTL_SECONDS)).toBeNull();
  });

  it("rejects tampering, another key and garbage", () => {
    const token = createPreviewToken(key, "tour", 3, now);
    const [body, sig] = token.split(".");
    const forged = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(body!, "base64url").toString()), i: 4 })).toString("base64url");
    expect(verifyPreviewToken(key, `${forged}.${sig}`, now)).toBeNull();
    expect(verifyPreviewToken(derivePreviewKey("y".repeat(40)), token, now)).toBeNull();
    for (const bad of ["", "abc", "a.b.c", `${body}.`, "x".repeat(400)]) expect(verifyPreviewToken(key, bad, now)).toBeNull();
  });

  it("refuses lifetimes longer than the limit, even if correctly signed", () => {
    const longLived = createPreviewToken(key, "city", 1, now, PREVIEW_TTL_SECONDS * 10);
    expect(verifyPreviewToken(key, longLived, now)).toBeNull();
  });

  it("carries no secret, user or session data", () => {
    const [body] = createPreviewToken(key, "place", 7, now).split(".");
    expect(Object.keys(JSON.parse(Buffer.from(body!, "base64url").toString())).sort()).toEqual(["e", "i", "n", "v", "x"]);
  });

  it("needs a strong server secret and a valid target", () => {
    expect(() => derivePreviewKey("short")).toThrow();
    expect(() => createPreviewToken(key, "place", 0, now)).toThrow();
  });
});
