import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { createCopywritingV2Provider } from "./copywriting-v2.provider";

describe("Copywriting V2 provider activation", () => {
  const config = {
    OPENAI_API_KEY: "synthetic-test-key",
    MARKETING_OPENAI_MODEL: "test-model",
  };

  it("stays disabled with an API key alone", () => {
    expect(() => createCopywritingV2Provider(config))
      .toThrow("COPYWRITING_V2_DISABLED");
  });

  it("requires both feature flags", () => {
    expect(() => createCopywritingV2Provider({
      ...config,
      MARKETING_AI_ENABLED: "true",
    })).toThrow("COPYWRITING_V2_DISABLED");

    expect(() => createCopywritingV2Provider({
      ...config,
      MARKETING_COPYWRITING_V2_ENABLED: "true",
    })).toThrow("COPYWRITING_V2_DISABLED");
  });
});
