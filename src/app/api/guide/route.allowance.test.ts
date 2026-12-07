import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const {
  createCompletion, enforceAllowance, rateLimit, emitFailure, snapshotSpy, knowledgeProviderSpy, promptFailure,
} = vi.hoisted(() => ({
  createCompletion: vi.fn(),
  enforceAllowance: vi.fn(),
  rateLimit: vi.fn(),
  emitFailure: vi.fn(),
  snapshotSpy: vi.fn(),
  knowledgeProviderSpy: vi.fn(),
  promptFailure: { error: undefined as Error | undefined },
}));

vi.mock("groq-sdk", () => {
  class MockGroq {
    chat = { completions: { create: createCompletion } };
  }
  return { default: MockGroq };
});
vi.mock("@/lib/rateLimit", () => ({ aiGuideRateLimit: { limit: rateLimit } }));
vi.mock("@/lib/guideAllowance.server", () => ({ enforceGuideDailyAllowance: enforceAllowance }));
vi.mock("@/lib/operations/operationalEvent", () => ({ emitOperationalFailure: emitFailure }));
vi.mock("@/lib/content/publicRepository.server", async importOriginal => {
  const actual = await importOriginal<typeof import("@/lib/content/publicRepository.server")>();
  return {
    ...actual,
    getPublicCitySnapshot: (...args: Parameters<typeof actual.getPublicCitySnapshot>) => {
      snapshotSpy(...args);
      return actual.getPublicCitySnapshot(...args);
    },
  };
});
vi.mock("@/lib/verifiedKnowledge.server", async importOriginal => {
  const actual = await importOriginal<typeof import("@/lib/verifiedKnowledge.server")>();
  return {
    ...actual,
    getVerifiedKnowledgeProvider: (...args: Parameters<typeof actual.getVerifiedKnowledgeProvider>) => {
      knowledgeProviderSpy(...args);
      return actual.getVerifiedKnowledgeProvider(...args);
    },
  };
});
vi.mock("@/lib/guidePrompt.server", async importOriginal => {
  const actual = await importOriginal<typeof import("@/lib/guidePrompt.server")>();
  return {
    ...actual,
    buildGuideSystemPrompt: (...args: Parameters<typeof actual.buildGuideSystemPrompt>) => {
      if (promptFailure.error) throw promptFailure.error;
      return actual.buildGuideSystemPrompt(...args);
    },
  };
});

import { POST } from "@/app/api/guide/route";

const placeQuestion = { question: "Why was it built?", citySlug: "lubeck", placeSlug: "holstentor", locale: "en" };

function guideRequest(body: object = placeQuestion, headers: Record<string, string> = {}) {
  return new Request("http://localhost/api/guide", { method: "POST", body: JSON.stringify(body), headers });
}

function providerError(status?: number) {
  return Object.assign(new Error("private provider detail"), status === undefined ? {} : { status });
}

function failureCodes() {
  return emitFailure.mock.calls.map(([failure]) => (failure as { code: string }).code);
}

describe("POST /api/guide allowance settlement", () => {
  let release: ReturnType<typeof vi.fn>;
  let consume: ReturnType<typeof vi.fn>;
  let complete: ReturnType<typeof vi.fn>;
  const runtimeEnvironment = process.env.CITYWALK_RUNTIME_ENV;

  beforeEach(() => {
    vi.clearAllMocks();
    promptFailure.error = undefined;
    process.env.GROQ_API_KEY = "test-key";
    delete process.env.CITYWALK_RUNTIME_ENV;
    release = vi.fn().mockResolvedValue(undefined);
    consume = vi.fn().mockResolvedValue(undefined);
    complete = vi.fn().mockResolvedValue(undefined);
    rateLimit.mockResolvedValue({ success: true, limit: 10, remaining: 9, reset: Date.now() + 60_000 });
    enforceAllowance.mockResolvedValue({
      success: true, limit: 3, remaining: 2, reset: 1_800_000_000_000, tier: "free", release, consume, complete,
    });
    createCompletion.mockResolvedValue({
      choices: [{
        message: { content: JSON.stringify({
          answer: "I do not have enough verified information.", groundingStatus: "insufficient_evidence", usedChunkIds: [],
        }) },
        finish_reason: "stop",
      }],
      usage: {},
    });
  });

  afterEach(() => {
    if (runtimeEnvironment === undefined) delete process.env.CITYWALK_RUNTIME_ENV;
    else process.env.CITYWALK_RUNTIME_ENV = runtimeEnvironment;
  });

  it.each([
    ["a timeout or connection error", undefined],
    ["a provider 500", 500],
    ["a provider 503", 503],
  ])("refunds the allowance after %s", async (_label, status) => {
    createCompletion.mockRejectedValue(providerError(status));
    const response = await POST(guideRequest());
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "AI Guide is temporarily unavailable." });
    expect(release).toHaveBeenCalledOnce();
    expect(consume).not.toHaveBeenCalled();
    expect(complete).not.toHaveBeenCalled();
    expect(failureCodes()).not.toContain("AI_PROVIDER_QUOTA_EXHAUSTED");
  });

  it("refunds the allowance after a provider 429 and raises a critical quota alert", async () => {
    createCompletion.mockRejectedValue(providerError(429));
    const response = await POST(guideRequest());
    expect(response.status).toBe(503);
    expect(release).toHaveBeenCalledOnce();
    expect(consume).not.toHaveBeenCalled();
    expect(emitFailure).toHaveBeenCalledWith(expect.objectContaining({
      code: "AI_PROVIDER_QUOTA_EXHAUSTED", severity: "critical", retryable: true, httpStatus: 429,
    }));
  });

  it.each([400, 404, 422])("consumes the allowance after a provider %s", async status => {
    createCompletion.mockRejectedValue(providerError(status));
    const response = await POST(guideRequest());
    expect(response.status).toBe(503);
    expect(consume).toHaveBeenCalledOnce();
    expect(release).not.toHaveBeenCalled();
    expect(failureCodes()).not.toContain("AI_PROVIDER_QUOTA_EXHAUSTED");
  });

  it("refunds the allowance after an internal error before the AI call", async () => {
    promptFailure.error = new Error("prompt assembly failed");
    const response = await POST(guideRequest());
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "AI Guide is temporarily unavailable." });
    expect(createCompletion).not.toHaveBeenCalled();
    expect(release).toHaveBeenCalledOnce();
    expect(consume).not.toHaveBeenCalled();
    expect(failureCodes()).toContain("AI_GUIDE_REQUEST_FAILED");
  });

  it("consumes the allowance for an insufficient-evidence answer and returns allowance metadata", async () => {
    const response = await POST(guideRequest());
    expect(response.status).toBe(200);
    const payload = await response.json();
    expect(payload).toMatchObject({ allowance: { kind: "daily_guide", remaining: 2 } });
    expect(complete).toHaveBeenCalledOnce();
    expect(complete).toHaveBeenCalledWith(payload);
    expect(release).not.toHaveBeenCalled();
    expect(consume).not.toHaveBeenCalled();
  });

  it("keeps the allowance consumed when storing the completed answer fails", async () => {
    complete.mockRejectedValue(new Error("store failed"));
    const response = await POST(guideRequest());
    expect(response.status).toBe(503);
    expect(consume).toHaveBeenCalledOnce();
    expect(release).not.toHaveBeenCalled();
  });

  it("reports a failed refund without masking the response", async () => {
    release.mockRejectedValue(new Error("database unavailable"));
    createCompletion.mockRejectedValue(providerError(500));
    const response = await POST(guideRequest());
    expect(response.status).toBe(503);
    expect(failureCodes()).toContain("AI_GUIDE_ALLOWANCE_RELEASE_FAILED");
  });
});

describe("POST /api/guide abuse limiting", () => {
  const runtimeEnvironment = process.env.CITYWALK_RUNTIME_ENV;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.GROQ_API_KEY = "test-key";
    delete process.env.CITYWALK_RUNTIME_ENV;
  });

  afterEach(() => {
    if (runtimeEnvironment === undefined) delete process.env.CITYWALK_RUNTIME_ENV;
    else process.env.CITYWALK_RUNTIME_ENV = runtimeEnvironment;
  });

  it.each([
    ["Place Chat", placeQuestion],
    ["City Chat", { question: "What should I see?", citySlug: "lubeck", scope: "city", locale: "en" }],
  ])("rejects a burst before any content or knowledge lookup (%s)", async (_label, body) => {
    rateLimit.mockResolvedValue({ success: false, limit: 10, remaining: 0, reset: 1_800_000_000_000 });
    const response = await POST(guideRequest(body));
    expect(response.status).toBe(429);
    expect(await response.json()).toMatchObject({ code: "guide_abuse_rate_limited" });
    expect(snapshotSpy).not.toHaveBeenCalled();
    expect(knowledgeProviderSpy).not.toHaveBeenCalled();
    expect(enforceAllowance).not.toHaveBeenCalled();
    expect(createCompletion).not.toHaveBeenCalled();
  });

  it("keys the burst limiter by cf-connecting-ip on the deployed edge", async () => {
    process.env.CITYWALK_RUNTIME_ENV = "production";
    rateLimit.mockResolvedValue({ success: false, limit: 10, remaining: 0, reset: 1_800_000_000_000 });
    await POST(guideRequest(placeQuestion, { "cf-connecting-ip": "203.0.113.7", "x-forwarded-for": "198.51.100.1" }));
    expect(rateLimit).toHaveBeenCalledWith("203.0.113.7");
    expect(failureCodes()).not.toContain("AI_GUIDE_CLIENT_IP_MISSING");
  });

  it("alerts when the deployed edge request has no client address", async () => {
    process.env.CITYWALK_RUNTIME_ENV = "production";
    rateLimit.mockResolvedValue({ success: false, limit: 10, remaining: 0, reset: 1_800_000_000_000 });
    await POST(guideRequest(placeQuestion, { "x-forwarded-for": "198.51.100.1" }));
    expect(rateLimit).toHaveBeenCalledWith("missing-client-ip");
    expect(emitFailure).toHaveBeenCalledWith(expect.objectContaining({
      code: "AI_GUIDE_CLIENT_IP_MISSING", severity: "warning",
    }));
  });
});
