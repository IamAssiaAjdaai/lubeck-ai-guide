// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const state = vi.hoisted(() => ({ windows: new Map<string, number>() }));

// Same counting contract as the PostgreSQL limiter: only accepted calls count.
vi.mock("@/lib/databaseRateLimit.server", () => ({
  consumeDatabaseRateLimit: async ({ scope, identifier, maxRequests }: { scope: string; identifier: string; maxRequests: number }) => {
    const key = `${scope}\0${identifier}`;
    const used = state.windows.get(key) ?? 0;
    if (used >= maxRequests) return { success: false };
    state.windows.set(key, used + 1);
    return { success: true };
  },
}));
vi.mock("@/lib/auth/server", () => ({
  getAuth: () => ({
    api: { getSession: async () => ({ user: { id: "traveler" }, session: { id: "session" } }) },
    $context: Promise.resolve({ password: { verify: async () => true } }),
  }),
}));
vi.mock("@/lib/auth/lifecycle/deleteAccount.server", () => ({
  WEB_DELETE_VERIFICATION_PREFIX: "account-delete-web:",
  deleteTravelerAccount: async () => {},
  deleteTravelerAccountByWebVerification: async () => {},
}));
vi.mock("@/db/client", () => ({
  getDb: () => ({ select: () => ({ from: () => ({ where: () => ({ limit: async () => [] }) }) }) }),
}));
vi.mock("@/lib/auth/lifecycle/email.server", () => ({
  deletionEmailConfiguration: () => ({}),
  sendAccountDeletionVerificationEmail: async () => {},
}));

import { POST as confirmDelete } from "./delete-confirm/route";
import { POST as requestDelete } from "./delete-request/route";
import { POST as deleteInApp } from "./delete/route";

const origin = "https://citywalk.example.test";
const ATTACKER = "203.0.113.66";
const TRAVELER = "198.51.100.7";

const post = (path: string, ip: string, body: unknown, headers: Record<string, string> = {}) =>
  new Request(`${origin}/api/account/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: origin, Host: "citywalk.example.test", "cf-connecting-ip": ip, ...headers },
    body: JSON.stringify(body),
  });
const confirm = (ip: string, n: number) =>
  confirmDelete(post("delete-confirm", ip, { confirm: true, token: String(n).padStart(43, "a") }));
const inApp = () =>
  deleteInApp(post("delete", TRAVELER, { confirm: true }, { "X-Citywalk-Account": "traveler" }));

describe("account lifecycle rate limits against one noisy caller", () => {
  beforeEach(() => {
    state.windows.clear();
    vi.stubEnv("BETTER_AUTH_SECRET", "synthetic-auth-secret");
    vi.stubEnv("CITYWALK_DATABASE_RUNTIME", "hyperdrive");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("leaves in-app and emailed deletion available to other people", async () => {
    for (let n = 0; n < 60; n += 1) await confirm(ATTACKER, n);

    expect((await confirm(ATTACKER, 99)).status).toBe(429);
    expect((await inApp()).status).toBe(200);
    expect((await confirm(TRAVELER, 100)).status).toBe(200);
  });

  it("keeps anonymous confirmations out of the signed-in deletion budget", async () => {
    // Several addresses can still fill the anonymous ceiling, but not this one.
    for (let n = 0; n < 70; n += 1) await confirm(`192.0.2.${n}`, n);

    expect((await inApp()).status).toBe(200);
  });

  it("does not let repeats for one address use up the shared request budget", async () => {
    for (let n = 0; n < 60; n += 1) await requestDelete(post("delete-request", ATTACKER, { email: "a@example.test" }));

    const response = await requestDelete(post("delete-request", TRAVELER, { email: "b@example.test" }));
    expect(response.status).toBe(200);
  });
});
