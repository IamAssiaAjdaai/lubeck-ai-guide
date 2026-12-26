// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const calls = vi.hoisted(() => ({
  consume: vi.fn(),
}));

vi.mock("@/lib/databaseRateLimit.server", () => ({
  consumeDatabaseRateLimit: calls.consume,
}));

import { limitLifecycle } from "./rateLimit.server";

beforeEach(() => {
  vi.clearAllMocks();
  calls.consume.mockResolvedValue({
    success: true,
    limit: 60,
    remaining: 59,
    reset: Date.now() + 60_000,
  });
  vi.stubEnv("BETTER_AUTH_SECRET", "synthetic-auth-secret");
});

afterEach(() => vi.unstubAllEnvs());

const windowMs = 15 * 60 * 1_000;
const scopes = () => calls.consume.mock.calls.map(([input]) => input.scope);

it("checks the address, then the target, then the shared ceiling", async () => {
  vi.stubEnv("CITYWALK_DATABASE_RUNTIME", "hyperdrive");
  await limitLifecycle("request", "private@example.test", new Headers({ "cf-connecting-ip": "203.0.113.5" }));

  expect(calls.consume.mock.calls.map(([input]) => input)).toEqual([
    { scope: "citywalk-account-request-ip", identifier: "203.0.113.5", maxRequests: 10, windowMs },
    { scope: "citywalk-account-request", identifier: "private@example.test", maxRequests: 3, windowMs },
    { scope: "citywalk-account-request-global", identifier: "all", maxRequests: 60, windowMs },
  ]);
});

it("skips the address window when the platform gives no address", async () => {
  await limitLifecycle("delete", "user", new Headers());

  expect(scopes()).toEqual(["citywalk-account-delete", "citywalk-account-delete-global"]);
});

it("rejects a limited target without using the shared ceiling", async () => {
  calls.consume.mockResolvedValueOnce({ success: false, limit: 3, remaining: 0, reset: 123 });

  await expect(limitLifecycle("request", "a@example.test", new Headers())).rejects.toMatchObject({
    code: "RATE_LIMITED",
    status: 429,
  });
  expect(scopes()).toEqual(["citywalk-account-request"]);
});

it("fails closed on missing auth-secret configuration", async () => {
  vi.stubEnv("BETTER_AUTH_SECRET", "");

  await expect(limitLifecycle("request", "x", new Headers())).rejects.toMatchObject({
    code: "UNAVAILABLE",
  });
  expect(calls.consume).not.toHaveBeenCalled();
});

it("sanitizes database failures", async () => {
  calls.consume.mockRejectedValue(new Error("private database detail"));

  await expect(limitLifecycle("delete", "x", new Headers())).rejects.toThrow(/^UNAVAILABLE$/);
});
