import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { isDeployedEdge, MISSING_CLIENT_IP_BUCKET, resolveClientIpBucket } from "@/lib/clientIp.server";

function request(headers: Record<string, string>) {
  return new Request("http://localhost/api/guide", { method: "POST", headers });
}

const production = { CITYWALK_RUNTIME_ENV: "production" };
const preview = { CITYWALK_RUNTIME_ENV: "preview" };
const development = { CITYWALK_RUNTIME_ENV: "development" };

describe("resolveClientIpBucket", () => {
  it("keys by cf-connecting-ip and ignores a spoofed x-forwarded-for", () => {
    expect(resolveClientIpBucket(request({
      "cf-connecting-ip": "203.0.113.7",
      "x-forwarded-for": "198.51.100.1, 203.0.113.7",
    }), production)).toEqual({ bucket: "203.0.113.7", source: "cf-connecting-ip" });
  });

  it.each([production, preview])("never trusts x-forwarded-for on the deployed edge (%o)", environment => {
    expect(resolveClientIpBucket(request({ "x-forwarded-for": "198.51.100.1" }), environment))
      .toEqual({ bucket: MISSING_CLIENT_IP_BUCKET, source: "missing" });
  });

  it("uses the first x-forwarded-for entry outside the deployed edge", () => {
    expect(resolveClientIpBucket(request({ "x-forwarded-for": "198.51.100.1, 10.0.0.1" }), development))
      .toEqual({ bucket: "198.51.100.1", source: "x-forwarded-for" });
    expect(resolveClientIpBucket(request({ "x-forwarded-for": "198.51.100.1" }), {}))
      .toEqual({ bucket: "198.51.100.1", source: "x-forwarded-for" });
  });

  it("groups IPv6 clients per /64", () => {
    const first = resolveClientIpBucket(request({ "cf-connecting-ip": "2001:db8:1:2:aaaa::1" }), production);
    const second = resolveClientIpBucket(request({ "cf-connecting-ip": "2001:db8:1:2:bbbb:cccc:dddd:eeee" }), production);
    expect(first).toEqual({ bucket: "2001:db8:1:2::/64", source: "cf-connecting-ip" });
    expect(second.bucket).toBe(first.bucket);
    expect(resolveClientIpBucket(request({ "cf-connecting-ip": "2001:db8:1:3::1" }), production).bucket)
      .not.toBe(first.bucket);
  });

  it("unwraps IPv4-mapped IPv6 addresses", () => {
    expect(resolveClientIpBucket(request({ "cf-connecting-ip": "::ffff:203.0.113.7" }), production))
      .toEqual({ bucket: "203.0.113.7", source: "cf-connecting-ip" });
  });

  it.each(["", "not-an-ip", "999.1.1.1", `1.1.1.1${" ".repeat(70)}x`])(
    "falls back to the missing bucket for an invalid address %j",
    value => {
      expect(resolveClientIpBucket(request({ "cf-connecting-ip": value }), production))
        .toEqual({ bucket: MISSING_CLIENT_IP_BUCKET, source: "missing" });
    },
  );

  it("falls back to the missing bucket when no header is present", () => {
    expect(resolveClientIpBucket(request({}), production)).toEqual({ bucket: MISSING_CLIENT_IP_BUCKET, source: "missing" });
    expect(resolveClientIpBucket(request({}), development)).toEqual({ bucket: MISSING_CLIENT_IP_BUCKET, source: "missing" });
  });
});

describe("isDeployedEdge", () => {
  it("is true only for production and preview", () => {
    expect(isDeployedEdge(production)).toBe(true);
    expect(isDeployedEdge({ CITYWALK_RUNTIME_ENV: " Preview " })).toBe(true);
    expect(isDeployedEdge(development)).toBe(false);
    expect(isDeployedEdge({})).toBe(false);
  });
});
