import { beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

/** The Expo plugin's browser hop must only lead to our sign-in providers. */
describe("GET /api/auth/expo-authorization-proxy", () => {
  let ask: (authorizationURL: string) => Promise<Response>;

  beforeAll(async () => {
    vi.stubEnv("BETTER_AUTH_SECRET", "local-synthetic-secret-for-tests-only-0000");
    vi.stubEnv("BETTER_AUTH_URL", "http://localhost:3000");
    // Never connected: this route does not touch the database.
    vi.stubEnv("DATABASE_URL", "postgresql://user:pw@127.0.0.1:1/unused");
    const { createCitywalkAuth } = await import("./factory.server");
    const auth = createCitywalkAuth();
    ask = (authorizationURL) => auth.handler(new Request(
      `http://localhost:3000/api/auth/expo-authorization-proxy?${new URLSearchParams({ authorizationURL, oauthState: "x" })}`,
    ));
  });

  it.each([
    "https://accounts.google.com/o/oauth2/v2/auth?state=s",
    "https://appleid.apple.com/auth/authorize?state=s",
  ])("redirects to %s", async (target) => {
    const response = await ask(target);
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(target);
  });

  it.each([
    "https://example.com/sign-in",
    "https://accounts.google.com.example.com/o/oauth2/v2/auth",
    "https://accounts.google.com@example.com/",
    "http://accounts.google.com/o/oauth2/v2/auth",
    "not a url",
  ])("refuses %s", async (target) => {
    const response = await ask(target);
    expect(response.status).toBe(400);
    expect(response.headers.get("location")).toBeNull();
  });
});
