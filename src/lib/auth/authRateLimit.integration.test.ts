// @vitest-environment node
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { like } from "drizzle-orm";

// Better Auth reads NODE_ENV once, when it is imported.
vi.hoisted(() => {
  Object.assign(process.env, { NODE_ENV: "production", VERCEL: "1" });
});
vi.mock("server-only", () => ({}));

import { createCitywalkAuth } from "./factory.server";
import { closeDb, getDb } from "@/db/client";
import { rateLimitEventsTable } from "@/db/rateLimitSchema";

const origin = "https://preview.example.test";
let auth: ReturnType<typeof createCitywalkAuth>;

const signIn = (email: string, ip: string) =>
  auth.handler(new Request(`${origin}/api/auth/sign-in/email`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: origin, "x-real-ip": ip },
    body: JSON.stringify({ email, password: "wrong-test-password" }),
  }));
const unknownEmail = () => `${randomUUID()}@example.test`;

describe.runIf(process.env.LIFECYCLE_DB_INTEGRATION === "1")("password sign-in rate limits", () => {
  beforeAll(() => {
    const target = new URL(process.env.DATABASE_URL!);
    if (target.hostname !== "127.0.0.1" || !/^\/cw_lifecycle_\d+$/.test(target.pathname)) throw new Error("Disposable loopback database required");
    vi.stubEnv("BETTER_AUTH_SECRET", "synthetic-auth-secret-at-least-32-characters");
    vi.stubEnv("BETTER_AUTH_URL", origin);
    auth = createCitywalkAuth({ allowEmailSignUp: true });
  });
  afterAll(async () => { await closeDb(); vi.unstubAllEnvs(); });

  it("limits one address and keeps the count in the database", async () => {
    const statuses = [];
    for (let n = 0; n < 4; n += 1) statuses.push((await signIn(unknownEmail(), "203.0.113.5")).status);
    expect(statuses).toEqual([401, 401, 401, 429]);
    const rows = await getDb().select().from(rateLimitEventsTable).where(like(rateLimitEventsTable.scope, "citywalk-auth%"));
    expect(rows.length).toBeGreaterThan(0);
  });

  it("gives another address its own budget", async () => {
    expect((await signIn(unknownEmail(), "198.51.100.7")).status).toBe(401);
  });

  it("limits guesses at one account across many addresses", async () => {
    const email = unknownEmail();
    const statuses = [];
    for (let n = 0; n < 25; n += 1) statuses.push((await signIn(email.toUpperCase(), `192.0.2.${n + 1}`)).status);
    expect(statuses.slice(0, 20)).toEqual(Array(20).fill(401));
    expect(statuses.slice(20)).toEqual(Array(5).fill(429));
    expect((await signIn(unknownEmail(), "192.0.2.200")).status).toBe(401);
  });
});
