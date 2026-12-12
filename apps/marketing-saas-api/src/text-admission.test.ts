// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { createPackProvider } from "./pack.provider";
import { parseControlledTextPricing, textCostBound } from "./text-admission";
import type { PackInput } from "./pack.contract";

const env = {
  OPENAI_API_KEY: "synthetic-stub-key",
  MARKETING_AI_ENABLED: "true",
  MARKETING_COPYWRITING_V2_ENABLED: "true",
  MARKETING_OPENAI_MODEL: "gpt-5.6-terra",
  MARKETING_TEXT_OPENAI_PROJECT_ID: "proj_synthetic",
};
const input: PackInput = {
  businessName: "Synthetischer Betrieb",
  goal: "sichtbarkeit",
  audience: "Fiktive Personen",
  channels: ["linkedin"],
  writingPreferences: ["Kurze Sätze."],
  facts: ["service", "process", "scope"].map(id => ({ id, statement: "Synthetisch", sourceUrls: [] })),
};
const phase = () => createPackProvider(false, env, true).countedCampaign!(input, ["service", "process", "scope"]).planning;

afterEach(() => vi.unstubAllGlobals());

it("ceilings include cache writes, the long-context multiplier, gross tax and FX", () => {
  const rate = { eurPerUsdPpm: 1_100_000, taxBps: 1900, countCallMicroEur: 0 };
  expect(textCostBound(1000, 3000, rate)).toBe(50397);
  expect(textCostBound(272000, 100, rate)).toBe(891691);
  expect(textCostBound(272001, 100, rate)).toBe(1782603);
  expect(textCostBound(1, 0, rate)).toBe(4);
  expect(() => parseControlledTextPricing({})).toThrow("LIVE_TEXT_PRICING_UNVERIFIED");
  expect(parseControlledTextPricing({
    MARKETING_LIVE_TEXT_PRICE_BOUND_VERIFIED: "true",
    MARKETING_TEXT_EUR_PER_USD_CEILING_PPM: "1000000",
    MARKETING_TEXT_TAX_CEILING_BPS: "0",
  }).countCallMicroEur).toBe(0);
});

it("sends matching schema and input over the SDK and uses each phase only once", async () => {
  const selection = (await createPackProvider(true).generate(input)).selection;
  const fetch = vi.fn(async (url: string, init: RequestInit) => {
    expect(init.method).toBe("POST");
    const value = url.endsWith("/input_tokens")
      ? { object: "response.input_tokens", input_tokens: 101 }
      : {
          model: "gpt-5.6-terra", service_tier: "default", status: "completed",
          usage: { input_tokens: 101, output_tokens: 50 },
          output: [{ type: "message", content: [{ type: "output_text", text: JSON.stringify(selection) }] }],
        };
    return Response.json(value);
  });
  vi.stubGlobal("fetch", fetch);
  const planning = phase();
  await expect(planning.generate(101)).rejects.toThrow("LIVE_TEXT_COUNT_REQUIRED");
  expect(fetch).not.toHaveBeenCalled();
  expect(await planning.count()).toBe(101);
  await expect(planning.count()).rejects.toThrow("LIVE_TEXT_REQUEST_ALREADY_ATTEMPTED");
  await expect(planning.generate(102)).rejects.toThrow("LIVE_TEXT_COUNT_REQUIRED");
  expect((await planning.generate(101)).selection).toEqual(selection);
  await expect(planning.generate(101)).rejects.toThrow("LIVE_TEXT_REQUEST_ALREADY_ATTEMPTED");
  expect(fetch).toHaveBeenCalledTimes(2);
  const [[countURL, count], [genURL, gen]] = fetch.mock.calls;
  expect(countURL).toBe("https://api.openai.com/v1/responses/input_tokens");
  expect(genURL).toBe("https://api.openai.com/v1/responses");
  expect(new Headers(gen.headers).get("openai-project")).toBe("proj_synthetic");
  expect(gen.redirect).toBe("error");
  expect(JSON.parse(String(gen.body))).toEqual({
    ...JSON.parse(String(count.body)),
    store: false,
    max_output_tokens: 3000,
    service_tier: "default",
  });
  expect(JSON.parse(String(count.body))).toMatchObject({
    tools: [], tool_choice: "none", model: "gpt-5.6-terra", truncation: "disabled",
    text: { format: { type: "json_schema", strict: true } },
  });
});

it("does not retry counting or accept missing counts or a different processing tier", async () => {
  const fetch = vi.fn()
    .mockResolvedValueOnce(Response.json({ error: "rate limited" }, { status: 429 }))
    .mockResolvedValueOnce(Response.json({ object: "response.input_tokens", input_tokens: "101" }))
    .mockResolvedValueOnce(Response.json({ object: "response.input_tokens", input_tokens: 101 }))
    .mockResolvedValueOnce(Response.json({ model: "gpt-5.6-terra", service_tier: "priority", status: "completed", output: [] }));
  vi.stubGlobal("fetch", fetch);
  await expect(phase().count()).rejects.toThrow();
  expect(fetch).toHaveBeenCalledTimes(1);
  await expect(phase().count()).rejects.toThrow("LIVE_TEXT_COUNT_INVALID");
  const planning = phase();
  await planning.count();
  await expect(planning.generate(101)).rejects.toThrow("LIVE_TEXT_USAGE_MISMATCH");
  expect(fetch).toHaveBeenCalledTimes(4);
  expect(() => createPackProvider(false, { ...env, MARKETING_OPENAI_MODEL: "other-model" }, true))
    .toThrow("PROVIDER_NOT_CONFIGURED");
});
