import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { createCompletion, enforceAllowance, rateLimit, ipDaily, globalDaily } = vi.hoisted(() => ({
  ipDaily: vi.fn(),
  globalDaily: vi.fn(),
  createCompletion: vi.fn(),
  enforceAllowance: vi.fn(),
  rateLimit: vi.fn(),
}));

vi.mock("groq-sdk", () => {
  class MockGroq {
    chat = {
      completions: {
        create: createCompletion,
      },
    };
  }

  return {
    default: MockGroq,
  };
});

vi.mock("@/lib/rateLimit", () => ({
  aiGuideRateLimit: {
    limit: rateLimit,
  },
  aiGuideIpDailyRateLimit: { limit: ipDaily },
  partnerGuideIpDailyRateLimit: { limit: ipDaily },
  aiGuideGlobalDailyRateLimit: { limit: globalDaily },
}));
vi.mock("@/lib/guideAllowance.server", () => ({
  enforceGuideDailyAllowance: enforceAllowance,
}));

import { POST } from "@/app/api/guide/route";

import {
  LUBECK_HISTORIC_TOUR_ID,
  TOUR_CONTEXT_VERSION,
} from "@/lib/tourContext";

function modelAnswer({
  answer,
  groundingStatus,
  usedChunkIds,
}: {
  answer: string;

  groundingStatus:
    | "grounded"
    | "insufficient_evidence";

  usedChunkIds: readonly string[];
}) {
  return JSON.stringify({
    answer,
    groundingStatus,
    usedChunkIds,
  });
}

describe("POST /api/guide", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    process.env.GROQ_API_KEY = "test-key";

    rateLimit.mockResolvedValue({
      success: true,

      limit: 10,

      remaining: 9,

      reset: Date.now() + 60_000,
    });

    ipDaily.mockResolvedValue({ success: true, limit: 50, remaining: 49, reset: Date.now() + 60_000 });
    globalDaily.mockResolvedValue({ success: true, limit: 2000, remaining: 1999, reset: Date.now() + 60_000 });

    enforceAllowance.mockResolvedValue({
      success: true,
      limit: 3,
      remaining: 2,
      reset: 1_800_000_000_000,
      tier: "free",
    });

    createCompletion.mockResolvedValue({
      choices: [
        {
          message: {
            content: modelAnswer({
              answer: "I do not have enough verified information.",

              groundingStatus: "insufficient_evidence",

              usedChunkIds: [],
            }),
          },

          finish_reason: "stop",
        },
      ],

      usage: {},
    });
  });

  it("limits by the platform address, not by a caller-chosen forwarded one", async () => {
    vi.stubEnv("CITYWALK_DATABASE_RUNTIME", "hyperdrive");
    for (const chosen of ["198.51.100.1", "198.51.100.2"]) {
      await POST(new Request("http://localhost/api/guide", {
        method: "POST",
        headers: { "x-forwarded-for": `${chosen}, 203.0.113.9`, "cf-connecting-ip": "203.0.113.9" },
        body: JSON.stringify({ question: "Why was it built?", citySlug: "lubeck", placeSlug: "holstentor", locale: "en" }),
      }));
    }
    expect(rateLimit.mock.calls).toEqual([["203.0.113.9"], ["203.0.113.9"]]);
    expect(enforceAllowance.mock.calls.map(([input]) => input.fallbackIdentity)).toEqual(["203.0.113.9", "203.0.113.9"]);
    vi.unstubAllEnvs();
  });

  it.each([429, 500, undefined])("releases a reservation and maps provider status %s to service failure", async status => {
    const release = vi.fn().mockResolvedValue(undefined);
    enforceAllowance.mockResolvedValue({
      success: true, limit: 3, remaining: 2, reset: 1_800_000_000_000, tier: "free", release,
    });
    createCompletion.mockRejectedValue(Object.assign(new Error("private provider detail"), { status }));

    const response = await POST(new Request("http://localhost/api/guide", {
      method: "POST",
      body: JSON.stringify({ question: "Why was it built?", citySlug: "lubeck", placeSlug: "holstentor", locale: "en" }),
    }));

    // Provider failures map to a gateway/service status (see classifyGuideFailure);
    // the reservation is released and no provider detail reaches the client.
    expect(response.status).toBeGreaterThanOrEqual(500);
    expect(await response.json()).toEqual({ error: "AI Guide is temporarily unavailable." });
    expect(release).toHaveBeenCalledOnce();
  });

  it("returns a previously completed answer without calling Groq again", async () => {
    enforceAllowance.mockResolvedValue({
      success: false, tier: "free", limit: 3, remaining: 1, reset: 1_800_000_000_000,
      replay: { answer: "A previous verified answer.", sources: [] },
    });
    const response = await POST(new Request("http://localhost/api/guide", {
      method: "POST",
      body: JSON.stringify({ question: "Why was it built?", citySlug: "lubeck", placeSlug: "holstentor", locale: "en",
        requestId: "123e4567-e89b-42d3-a456-426614174000" }),
    }));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ answer: "A previous verified answer.", allowance: { remaining: 1 } });
    expect(createCompletion).not.toHaveBeenCalled();
  });

  it("returns authoritative daily allowance metadata separately from abuse limits", async () => {
    const response = await POST(new Request("http://localhost/api/guide", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-forwarded-for": "127.0.0.1" },
      body: JSON.stringify({
        question: "When was this built?",
        citySlug: "lubeck",
        placeSlug: "holstentor",
        locale: "en",
        visitorId: "123e4567-e89b-42d3-a456-426614174000",
      }),
    }));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      allowance: {
        kind: "daily_guide",
        tier: "free",
        limit: 3,
        remaining: 2,
        resetAt: 1_800_000_000_000,
      },
    });
    expect(enforceAllowance).toHaveBeenCalledWith(expect.objectContaining({
      citySlug: "lubeck",
      visitorId: "123e4567-e89b-42d3-a456-426614174000",
    }));
  });

  it("labels daily exhaustion without conflating it with the IP abuse limiter", async () => {
    enforceAllowance.mockResolvedValueOnce({
      success: false,
      limit: 3,
      remaining: 0,
      reset: 1_800_000_000_000,
      tier: "free",
    });
    const daily = await POST(new Request("http://localhost/api/guide", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question: "Question", citySlug: "lubeck", placeSlug: "holstentor", locale: "en",
      }),
    }));
    expect(daily.status).toBe(429);
    await expect(daily.json()).resolves.toMatchObject({
      code: "guide_daily_allowance_reached",
      allowance: { kind: "daily_guide", remaining: 0 },
    });

    rateLimit.mockResolvedValueOnce({ success: false, limit: 10, remaining: 0, reset: 123 });
    const abuse = await POST(new Request("http://localhost/api/guide", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question: "Question", citySlug: "lubeck", placeSlug: "holstentor", locale: "en",
      }),
    }));
    expect(abuse.status).toBe(429);
    await expect(abuse.json()).resolves.toEqual({
      error: "Too many AI questions. Please try again later.",
      code: "guide_abuse_rate_limited",
    });
  });

  it("builds trusted multi-stop RAG context", async () => {
    createCompletion.mockResolvedValueOnce({
      choices: [
        {
          message: {
            content: modelAnswer({
              answer: "A contextual verified answer.",

              groundingStatus: "grounded",

              usedChunkIds: [
                "rathaus-political-role",
                "holstentor-history",
                "fake-chunk",
              ],
            }),
          },

          finish_reason: "stop",
        },
      ],

      usage: {},
    });
    const request = new Request("http://localhost/api/guide", {
      method: "POST",

      headers: {
        "Content-Type": "application/json",

        "x-forwarded-for": "127.0.0.1",
      },

      body: JSON.stringify({
        question: "How does this connect to the earlier stops?",

        citySlug: "lubeck",
        placeSlug: "rathaus",

        locale: "en",

        history: [],

        tourContext: {
          version: TOUR_CONTEXT_VERSION,

          tourId: LUBECK_HISTORIC_TOUR_ID,

          currentStop: "rathaus",

          visitedStops: ["holstentor", "marienkirche"],
        },
      }),
    });

    const response = await POST(request);

    expect(response.status).toBe(200);

    const data = await response.json();

    expect(data.answer).toBe("A contextual verified answer.");

    expect(Array.isArray(data.sources)).toBe(true);

    expect(data.sources.length).toBeGreaterThan(0);

    expect(
      data.sources.some(
        (source: { placeSlug: string }) => source.placeSlug === "rathaus",
      ),
    ).toBe(true);

    expect(
      data.sources.some(
        (source: { placeSlug: string }) =>
          source.placeSlug === "heiligen-geist-hospital",
      ),
    ).toBe(false);

    for (const source of data.sources) {
      expect(Object.keys(source).sort()).toEqual(
        ["chunkIds", "citySlug", "label", "placeSlug", "url", "verifiedAt"].sort(),
      );
    }
    expect(
      data.sources.some(
        (source: Record<string, unknown>) =>
          "question" in source ||
          "score" in source ||
          "prompt" in source ||
          "history" in source ||
          "latitude" in source ||
          "longitude" in source,
      ),
    ).toBe(false);
    expect(data.answer).toBe("A contextual verified answer.");
    expect(
      data.sources.some(
        (source: { placeSlug: string }) => source.placeSlug === "rathaus",
      ),
    ).toBe(true);

    expect(
      data.sources.some(
        (source: { placeSlug: string }) => source.placeSlug === "holstentor",
      ),
    ).toBe(true);

    expect(
      data.sources.some(
        (source: { placeSlug: string }) => source.placeSlug === "marienkirche",
      ),
    ).toBe(false);

    expect(
      data.sources.some(
        (source: { placeSlug: string }) =>
          source.placeSlug === "heiligen-geist-hospital",
      ),
    ).toBe(false);

    expect(JSON.stringify(data)).not.toContain("[[SOURCES:");
    expect(createCompletion).toHaveBeenCalledOnce();

    const groqRequest = createCompletion.mock.calls[0][0];

    expect(groqRequest.reasoning_effort).toBe("low");

    expect(groqRequest.include_reasoning).toBe(false);

    expect(groqRequest.max_completion_tokens).toBe(1024);

    expect(groqRequest.response_format).toMatchObject({
      type: "json_schema",

      json_schema: {
        name: "citywalk_guide_answer",

        strict: true,
      },
    });

    expect(groqRequest).not.toHaveProperty("max_tokens");

    const systemMessage = groqRequest.messages.find(
      (message: {
        role: string;

        content: string;
      }) => message.role === "system",
    );

    expect(systemMessage.content).toContain("3 of 5");

    expect(systemMessage.content).toContain("Holstentor");

    expect(systemMessage.content).toContain("Marienkirche");

    expect(systemMessage.content).toContain(
      "NEXT STOP:\nHeiligen-Geist-Hospital",
    );

    expect(systemMessage.content).toContain("VERIFIED RETRIEVED KNOWLEDGE");

    expect(systemMessage.content).toContain("rathaus-political-role");

    expect(systemMessage.content).toContain("holstentor-history");

    expect(systemMessage.content).toContain("marienkirche-history");

    /*
     * Hospital is the NEXT stop.
     * Its factual chunk must not
     * be injected.
     */
    expect(systemMessage.content).not.toContain("hospital-foundation");

    /*
     * Source URLs stay server-side.
     */
    expect(systemMessage.content).not.toContain("https://");

    expect(systemMessage.content).not.toMatch(
      /latitude|longitude|"lat"|"lng"/i,
    );
  });


  it("never sends precise walk coordinates or deadline timestamps to Groq", async () => {
    const preciseStart = { lat: 53.861234, lng: 10.681234 };
    const preciseFinish = { lat: 53.872345, lng: 10.692345 };
    const preciseDeadline = 1_800_123_456_789;

    const response = await POST(
      new Request("http://localhost/api/guide", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: "I am tired. What should I do?",
          citySlug: "lubeck",
          placeSlug: "holstentor",
          locale: "en",
          walkContext: {
            visited: [],
            remaining: ["holstentor"],
            interests: ["architecture"],
            walking: "balanced",
            minutesRemaining: 60,
            deadline: preciseDeadline,
            start: preciseStart,
            finish: preciseFinish,
          },
        }),
      }),
    );

    expect(response.status).toBe(200);
    expect(createCompletion).toHaveBeenCalledOnce();

    const groqRequest = createCompletion.mock.calls[0][0];
    const serializedGroqRequest = JSON.stringify(groqRequest);

    expect(serializedGroqRequest).not.toContain(String(preciseStart.lat));
    expect(serializedGroqRequest).not.toContain(String(preciseStart.lng));
    expect(serializedGroqRequest).not.toContain(String(preciseFinish.lat));
    expect(serializedGroqRequest).not.toContain(String(preciseFinish.lng));
    expect(serializedGroqRequest).not.toContain(String(preciseDeadline));
    expect(serializedGroqRequest).not.toMatch(/"lat"|"lng"|"start"|"finish"|"deadline"/);

    const currentTurn = groqRequest.messages[groqRequest.messages.length - 1];
    expect(currentTurn.content).toContain("privacy-minimized");
    expect(currentTurn.content).toContain('"hasDeadline":true');
    expect(currentTurn.content).toContain('"hasFinishPoint":true');
    expect(currentTurn.content).toContain('"minutesRemaining":60');
    expect(currentTurn.content).toContain('"remaining":["holstentor"]');
  });

  it("returns the official source for a grounded Holstentor answer", async () => {
    createCompletion.mockResolvedValueOnce({
      choices: [
        {
          message: {
            content: modelAnswer({
              answer: "The Holstentor was built between 1464 and 1478.",

              groundingStatus: "grounded",

              usedChunkIds: ["holstentor-history"],
            }),
          },

          finish_reason: "stop",
        },
      ],

      usage: {},
    });

    const response = await POST(
      new Request("http://localhost/api/guide", {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
        },

        body: JSON.stringify({
          question: "When was this gate built?",

          citySlug: "lubeck",
          placeSlug: "holstentor",

          locale: "en",

          history: [],
        }),
      }),
    );

    const data = await response.json();

    expect(response.status).toBe(200);

    expect(data.answer).toContain("1464");

    expect(data.answer).toContain("1478");

    expect(data.sources).toEqual([
      expect.objectContaining({
        placeSlug: "holstentor",

        url: "https://museum-holstentor.de/about-holstentor",

        chunkIds: ["holstentor-history"],
      }),
    ]);
  });

  it("retries once when a grounded answer has no valid chunk IDs", async () => {
    createCompletion
      .mockResolvedValueOnce({
        choices: [
          {
            message: {
              content: modelAnswer({
                answer: "The gate was built between 1464 and 1478.",

                groundingStatus: "grounded",

                usedChunkIds: ["fake-chunk"],
              }),
            },

            finish_reason: "stop",
          },
        ],

        usage: {},
      })
      .mockResolvedValueOnce({
        choices: [
          {
            message: {
              content: modelAnswer({
                answer: "The Holstentor was built between 1464 and 1478.",

                groundingStatus: "grounded",

                usedChunkIds: ["holstentor-history"],
              }),
            },

            finish_reason: "stop",
          },
        ],

        usage: {},
      });

    const response = await POST(
      new Request("http://localhost/api/guide", {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
        },

        body: JSON.stringify({
          question: "When was this gate built?",

          citySlug: "lubeck",
          placeSlug: "holstentor",

          locale: "en",
        }),
      }),
    );

    const data = await response.json();

    expect(response.status).toBe(200);

    expect(createCompletion).toHaveBeenCalledTimes(2);

    expect(
      createCompletion.mock.calls[1][0].messages[0].content,
    ).toContain("ATTRIBUTION CORRECTION");

    expect(data.answer).toContain("1464");

    expect(data.sources[0].chunkIds).toEqual(["holstentor-history"]);
  });

  it("fails closed after one retry without valid grounded attribution", async () => {
    createCompletion.mockResolvedValue({
      choices: [
        {
          message: {
            content: modelAnswer({
              answer: "The gate was built between 1464 and 1478.",

              groundingStatus: "grounded",

              usedChunkIds: ["fake-chunk"],
            }),
          },

          finish_reason: "stop",
        },
      ],

      usage: {},
    });

    const response = await POST(
      new Request("http://localhost/api/guide", {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
        },

        body: JSON.stringify({
          question: "When was this gate built?",

          citySlug: "lubeck",
          placeSlug: "holstentor",

          locale: "en",
        }),
      }),
    );

    const data = await response.json();

    expect(response.status).toBe(200);

    expect(createCompletion).toHaveBeenCalledTimes(2);

    expect(data.answer).toBe(
      "I don't have enough verified information to answer that.",
    );

    expect(data.answer).not.toContain("1464");

    expect(data.sources).toEqual([]);
  });

  it("accepts insufficient evidence without sources or a retry", async () => {
    const response = await POST(
      new Request("http://localhost/api/guide", {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
        },

        body: JSON.stringify({
          question: "What happened here yesterday?",

          citySlug: "lubeck",
          placeSlug: "holstentor",

          locale: "en",
        }),
      }),
    );

    const data = await response.json();

    expect(response.status).toBe(200);

    expect(createCompletion).toHaveBeenCalledOnce();

    // Never the model's own wording: the fixed translated text.
    expect(data.answer).toBe("I don't have enough verified information to answer that.");

    expect(data.sources).toEqual([]);
  });

  describe("daily abuse caps", () => {
    const ask = (init: { body?: string; headers?: Record<string, string> } = {}) => POST(new Request("http://localhost/api/guide", {
      method: "POST",
      headers: init.headers,
      body: init.body ?? JSON.stringify({ question: "Why was it built?", citySlug: "lubeck", placeSlug: "holstentor", locale: "en" }),
    }));

    it("refunds the allowance and answers 429 when the network address reached its daily cap", async () => {
      const release = vi.fn().mockResolvedValue(undefined);
      enforceAllowance.mockResolvedValue({ success: true, limit: 3, remaining: 2, reset: 1, tier: "free", release });
      ipDaily.mockResolvedValue({ success: false, limit: 50, remaining: 0, reset: 123 });
      const response = await ask();
      expect(response.status).toBe(429);
      expect((await response.json()).code).toBe("guide_abuse_rate_limited");
      expect(release).toHaveBeenCalledOnce();
      expect(globalDaily).not.toHaveBeenCalled();
      expect(createCompletion).not.toHaveBeenCalled();
    });

    it("refunds the allowance and answers 429 when the service-wide daily cap is reached", async () => {
      const release = vi.fn().mockResolvedValue(undefined);
      enforceAllowance.mockResolvedValue({ success: true, limit: 3, remaining: 2, reset: 1, tier: "free", release });
      globalDaily.mockResolvedValue({ success: false, limit: 2000, remaining: 0, reset: 123 });
      const response = await ask();
      expect(response.status).toBe(429);
      expect(release).toHaveBeenCalledOnce();
      expect(createCompletion).not.toHaveBeenCalled();
    });

    it("does not count paid travelers against the shared caps", async () => {
      enforceAllowance.mockResolvedValue({ success: true, limit: 20, remaining: 19, reset: 1, tier: "premium" });
      await ask();
      expect(ipDaily).not.toHaveBeenCalled();
      expect(globalDaily).not.toHaveBeenCalled();
    });

    it("rejects an oversized body before parsing it", async () => {
      const declared = await ask({ headers: { "content-length": "70000" }, body: "{}" });
      expect(declared.status).toBe(413);
      const actual = await ask({ body: JSON.stringify({ question: "x", pad: "a".repeat(70_000) }) });
      expect(actual.status).toBe(413);
      expect(enforceAllowance).not.toHaveBeenCalled();
    });
  });

  it("keeps requests without tour context working", async () => {
    const request = new Request("http://localhost/api/guide", {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify({
        question: "Why is this gate important?",

        citySlug: "lubeck",
        placeSlug: "holstentor",

        locale: "en",

        history: [],
      }),
    });

    const response = await POST(request);

    expect(response.status).toBe(200);

    expect(createCompletion).toHaveBeenCalledOnce();

    const systemMessage = createCompletion.mock.calls[0][0].messages[0];

    expect(systemMessage.content).toContain("No active tour context.");

    expect(systemMessage.content).toContain("VERIFIED RETRIEVED KNOWLEDGE");

    expect(systemMessage.content).toContain("holstentor-history");
  });

  it("rejects forged current-stop context", async () => {
    const request = new Request("http://localhost/api/guide", {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify({
        question: "Tell me about this place.",

        citySlug: "lubeck",
        placeSlug: "holstentor",

        locale: "en",

        tourContext: {
          version: TOUR_CONTEXT_VERSION,

          tourId: LUBECK_HISTORIC_TOUR_ID,

          currentStop: "rathaus",

          visitedStops: [],
        },
      }),
    });

    const response = await POST(request);

    expect(response.status).toBe(400);

    expect(createCompletion).not.toHaveBeenCalled();
  });

  it("anchors ambiguous follow-up questions to the current stop", async () => {
    const request = new Request("http://localhost/api/guide", {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify({
        question: "Why is it famous?",

        citySlug: "lubeck",
        placeSlug: "heiligen-geist-hospital",

        locale: "en",

        history: [
          {
            role: "user",

            text: "Why is Holstentor important?",
          },
          {
            role: "assistant",

            text: "Holstentor was built between 1464 and 1478.",
          },
        ],

        tourContext: {
          version: TOUR_CONTEXT_VERSION,

          tourId: LUBECK_HISTORIC_TOUR_ID,

          currentStop: "heiligen-geist-hospital",

          visitedStops: ["holstentor", "marienkirche", "rathaus"],
        },
      }),
    });

    const response = await POST(request);

    expect(response.status).toBe(200);

    const groqRequest = createCompletion.mock.calls[0][0];

    const currentTurn = groqRequest.messages[groqRequest.messages.length - 1];

    expect(currentTurn.role).toBe("user");

    expect(currentTurn.content).toContain(
      "CURRENT STOP:\nHeiligen-Geist-Hospital",
    );

    expect(currentTurn.content).toContain(
      "CURRENT QUESTION:\nWhy is it famous?",
    );

    expect(currentTurn.content).toContain("refer to CURRENT STOP");

    /*
     * Current stop RAG evidence
     * must be available despite
     * previous-stop conversation.
     */
    const systemMessage = groqRequest.messages[0];

    expect(systemMessage.content).toContain("hospital-foundation");
  });
});
