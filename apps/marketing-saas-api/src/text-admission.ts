import { ApiError } from "./errors";

export const controlledTextModel = "gpt-5.6-terra";
export const controlledTextTier = "default";
export const controlledTextCap = 750_000;
export const controlledTextAttempts = 3;
export const controlledTextContext = 1_050_000;

export type ControlledTextPricing = {
  // Whole parts per million, already including conversion/payment headroom.
  eurPerUsdPpm: number;
  taxBps: number;
  // The official endpoint is free. An operator may reserve extra headroom.
  countCallMicroEur: number;
};

export function parseControlledTextPricing(env: Record<string, string | undefined>): ControlledTextPricing {
  function integer(key: string, min: number, max: number, fallback?: string) {
    const raw = env[key] ?? fallback;
    const value = Number(raw);
    if (!raw || !/^\d+$/.test(raw) || !Number.isSafeInteger(value) || value < min || value > max)
      throw new ApiError(503, "LIVE_TEXT_PRICING_UNVERIFIED");
    return value;
  }
  if (env.MARKETING_LIVE_TEXT_PRICE_BOUND_VERIFIED !== "true")
    throw new ApiError(503, "LIVE_TEXT_PRICING_UNVERIFIED");
  return {
    eurPerUsdPpm: integer("MARKETING_TEXT_EUR_PER_USD_CEILING_PPM", 1, 5_000_000),
    taxBps: integer("MARKETING_TEXT_TAX_CEILING_BPS", 0, 10000),
    countCallMicroEur: integer("MARKETING_TEXT_COUNT_CALL_CEILING_MICRO_EUR", 0, controlledTextCap, "0"),
  };
}

export function validControlledInputTokens(input: number) {
  return Number.isSafeInteger(input) && input > 0 && input <= controlledTextContext;
}

export function textCostBound(input: number, output: number, pricing: ControlledTextPricing) {
  if (!validControlledInputTokens(input) || !Number.isSafeInteger(output) || output < 0 || output > 128_000)
    throw new ApiError(502, "LIVE_TEXT_COUNT_INVALID");
  // Terra list rates, in USD cents per million. Assume every input token incurs
  // the 1.25× cache-write rate, even if some later qualify for a cache discount.
  const long = input > 272_000;
  const inputRate = long ? 500n : 250n;
  const outputRate = long ? 1800n : 1200n;
  const usd = BigInt(input) * inputRate + BigInt(output) * outputRate;
  const gross = usd * BigInt(pricing.eurPerUsdPpm) * BigInt(10000 + pricing.taxBps);
  const denominator = 1_000_000_000_000n;
  return Number((gross + denominator - 1n) / denominator);
}
