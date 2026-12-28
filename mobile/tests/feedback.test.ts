// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

vi.mock("../src/lib/api/instance", () => ({ citywalkApi: { origin: "https://api.citywalk.test" } }));

import { feedbackBody, sendFeedback, type FeedbackDraft } from "../src/lib/feedback";

const draft: FeedbackDraft = {
  area: "map",
  rating: 4,
  message: "  The route was easy to follow.  ",
  locale: "de",
  context: { screen: "map", appVersion: "1.0.1", platform: "android" },
};

describe("app feedback client", () => {
  it("sends only the listed fields, with the message trimmed", () => {
    expect(feedbackBody(draft)).toEqual({
      area: "map", rating: 4, message: "The route was easy to follow.", locale: "de",
      screen: "map", appVersion: "1.0.1", platform: "android",
    });
  });

  it("leaves screen, version and platform out when the traveler turns context off", () => {
    const body = feedbackBody({ ...draft, context: null });
    expect(Object.keys(body).sort()).toEqual(["area", "locale", "message", "rating"]);
  });

  it("leaves the rating out when none was chosen", () => {
    expect(feedbackBody({ ...draft, rating: null })).not.toHaveProperty("rating");
  });

  it("posts anonymously: no cookies, no account header", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response("{}", { status: 201 }));
    expect(await sendFeedback(draft, fetchImpl as unknown as typeof fetch)).toBe("sent");
    const [url, init] = fetchImpl.mock.calls[0] as [URL, RequestInit];
    expect(String(url)).toBe("https://api.citywalk.test/api/feedback");
    expect(init.method).toBe("POST");
    expect(init.credentials).toBe("omit");
    expect(Object.keys(init.headers as Record<string, string>).sort()).toEqual(["Accept", "Content-Type"]);
  });

  it.each([
    [429, "too-many"],
    [400, "failed"],
    [503, "failed"],
  ])("maps HTTP %i to %s", async (status, expected) => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response("{}", { status }));
    expect(await sendFeedback(draft, fetchImpl as unknown as typeof fetch)).toBe(expected);
  });

  it("reports a network failure instead of throwing", async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new Error("offline"));
    expect(await sendFeedback(draft, fetchImpl as unknown as typeof fetch)).toBe("failed");
  });
});

describe("feedback entry points", () => {
  const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

  it("is reachable from Profile for guests and signed-in travelers alike", () => {
    const profile = read("../src/app/profile.tsx");
    const legalMenu = profile.slice(profile.indexOf('testID="profile-legal-menu"'));
    expect(legalMenu).toContain('"/feedback"');
    expect(legalMenu).toContain('label("feedback.rowTitle")');
  });

  it("is a registered screen that needs no account", () => {
    expect(read("../src/app/_layout.tsx")).toContain('name="feedback"');
    const screen = read("../src/app/feedback.tsx");
    expect(screen).not.toContain("nativeAuthClient");
    expect(screen).toContain("FEEDBACK_AREAS");
  });
});
