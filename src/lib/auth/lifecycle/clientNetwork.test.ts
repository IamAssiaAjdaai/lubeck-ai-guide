// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import { clientNetwork } from "./clientNetwork";

const headers = (values: Record<string, string>) => new Headers(values);

afterEach(() => vi.unstubAllEnvs());

describe("clientNetwork", () => {
  it("trusts only the Cloudflare address header on Cloudflare", () => {
    vi.stubEnv("CITYWALK_DATABASE_RUNTIME", "hyperdrive");
    expect(clientNetwork(headers({ "cf-connecting-ip": "203.0.113.5", "x-forwarded-for": "1.2.3.4" }))).toBe("203.0.113.5");
    expect(clientNetwork(headers({ "x-forwarded-for": "1.2.3.4", "x-real-ip": "1.2.3.4" }))).toBeUndefined();
  });

  it("trusts only x-real-ip on Vercel and nothing elsewhere", () => {
    vi.stubEnv("CITYWALK_DATABASE_RUNTIME", "");
    vi.stubEnv("VERCEL", "1");
    expect(clientNetwork(headers({ "x-real-ip": "203.0.113.5", "cf-connecting-ip": "1.2.3.4" }))).toBe("203.0.113.5");
    vi.stubEnv("VERCEL", "");
    expect(clientNetwork(headers({ "x-real-ip": "203.0.113.5" }))).toBeUndefined();
  });

  it("groups IPv6 by /64 and rejects anything that is not an address", () => {
    vi.stubEnv("CITYWALK_DATABASE_RUNTIME", "hyperdrive");
    const of = (value: string) => clientNetwork(headers({ "cf-connecting-ip": value }));
    expect(of("2001:DB8:1:2:aaaa::1")).toBe("2001:db8:1:2::/64");
    expect(of("2001:db8:1:2:ffff:ffff:ffff:ffff")).toBe("2001:db8:1:2::/64");
    expect(of("2001:db8:1:3::1")).toBe("2001:db8:1:3::/64");
    expect(of("::ffff:203.0.113.5")).not.toBe(of("::ffff:203.0.113.6"));
    expect(of("not-an-address")).toBeUndefined();
  });
});
