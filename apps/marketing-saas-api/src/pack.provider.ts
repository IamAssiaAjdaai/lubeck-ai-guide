import "server-only";
import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import {
  packSelectionSchema,
  validateCopywritingV2,
  hooks,
  callsToAction,
  actions,
  type PackInput,
  type PackSelection,
} from "./pack.contract";
import { packMessages } from "./pack.prompt";
import { createCopywritingV2Provider, copywritingRequest, maxCopywritingOutputTokens, type CopywritingV2Result } from "./copywriting-v2.provider";
import { controlledTextModel, controlledTextTier, validControlledInputTokens } from "./text-admission";
import type { ResponseCreateParamsNonStreaming } from "openai/resources/responses/responses";
import { ApiError } from "./errors";
export const maxOutputTokens = 3000;
export type ProviderResult = {
  selection: unknown;
  inputTokens: number;
  outputTokens: number;
  model?: string;
};
type CountedPhase<Result> = {
  maxOutputTokens: number;
  count(): Promise<number>;
  generate(exactInputTokens: number): Promise<Result>;
};
export type CountedTextCampaign = {
  planning: CountedPhase<ProviderResult>;
  copy: CountedPhase<CopywritingV2Result>;
};

function planningRequest(model: string, input: PackInput) {
  return {
    model,
    input: packMessages(input),
    text: { format: zodTextFormat(packSelectionSchema, "marketing_pack_v1") },
    max_output_tokens: maxOutputTokens,
    store: false as const,
  };
}

export interface PackProvider {
  name: string;
  model: string;
  inputRate: number;
  outputRate: number;
  generate(input: PackInput): Promise<ProviderResult>;
  countedCampaign?(input: PackInput, themeIds: readonly string[]): CountedTextCampaign;
  copywritingV2?: {
    maxOutputTokens: number;
    generate: ReturnType<typeof createCopywritingV2Provider>["generate"];
  };
}
export function createPackProvider(
  demo: boolean,
  env: Record<string, string | undefined> = process.env,
  controlled = false,
): PackProvider {
  if (demo)
    return {
      name: "demo",
      model: "deterministic-local-v2",
      inputRate: 0,
      outputRate: 0,
      async generate(input) {
        const selection: PackSelection = {
          schemaVersion: 1,
          days: actions.map((action, i) => ({
            day: i + 1,
            action,
            channel: input.channels[i % input.channels.length],
            time: "09:00",
            factIds: [input.facts[i % input.facts.length].id],
          })),
          posts: [0, 1, 2].map((i) => ({
            channel: input.channels[i % input.channels.length],
            hook: hooks[i],
            factIds: [input.facts[i % input.facts.length].id],
          })),
          hooks: [hooks[0], hooks[1], hooks[2]],
          cta: callsToAction[0],
        };
        return { selection, inputTokens: 0, outputTokens: 0 };
      },
    };
  if (controlled) return createCountedTextProvider(env);

  const inputRate = Number(env.MARKETING_INPUT_EUR_PER_MILLION),
    outputRate = Number(env.MARKETING_OUTPUT_EUR_PER_MILLION);
  if (
    env.MARKETING_AI_ENABLED !== "true" ||
    !env.OPENAI_API_KEY ||
    !env.MARKETING_OPENAI_MODEL ||
    !Number.isFinite(inputRate) ||
    !Number.isFinite(outputRate) ||
    inputRate <= 0 ||
    outputRate <= 0
  )
    throw new ApiError(503, "PROVIDER_NOT_CONFIGURED");
  // No ambient base URL, tools, storage, SDK retries or auto-regeneration.
  const client = new OpenAI({
    apiKey: env.OPENAI_API_KEY,
    baseURL: "https://api.openai.com/v1",
    timeout: 20000,
    maxRetries: 0,
  });
  return {
    name: "openai",
    copywritingV2: env.MARKETING_COPYWRITING_V2_ENABLED === "true"
      ? {
          maxOutputTokens: maxCopywritingOutputTokens,
          generate: createCopywritingV2Provider(env).generate,
        }
      : undefined,
    model: env.MARKETING_OPENAI_MODEL,
    inputRate,
    outputRate,
    async generate(input) {
      const response = await client.responses.parse(
        planningRequest(env.MARKETING_OPENAI_MODEL!, input),
      );
      // Missing partial usage is unknown cost, never a known zero-token charge.
      // Throw before returning so PackService retains the reservation and attempt.
      const usage = response.usage;
      if (
        !usage ||
        !Number.isSafeInteger(usage.input_tokens) || usage.input_tokens <= 0 ||
        !Number.isSafeInteger(usage.output_tokens) || usage.output_tokens < 0
      ) throw new Error("MISSING_PROVIDER_USAGE");
      return {
        selection: response.output_parsed,
        model: response.model,
        inputTokens: usage.input_tokens,
        outputTokens: usage.output_tokens,
      };
    },
  };
}

function createCountedTextProvider(env: Record<string, string | undefined>): PackProvider {
  const project = env.MARKETING_TEXT_OPENAI_PROJECT_ID;
  if (process.env.OPENAI_CUSTOM_HEADERS || env.MARKETING_AI_ENABLED !== "true" ||
      env.MARKETING_COPYWRITING_V2_ENABLED !== "true" ||
      env.MARKETING_OPENAI_MODEL !== controlledTextModel ||
      !env.OPENAI_API_KEY || !project || !/^proj_[A-Za-z0-9_-]+$/.test(project)) {
    throw new ApiError(503, "PROVIDER_NOT_CONFIGURED");
  }
  const client = new OpenAI({
    apiKey: env.OPENAI_API_KEY,
    project,
    organization: null,
    adminAPIKey: null,
    logLevel: "off",
    baseURL: "https://api.openai.com/v1",
    timeout: 20000,
    maxRetries: 0,
    fetchOptions: { redirect: "error" },
  });
  function phase<Result>(
    request: ReturnType<typeof planningRequest> | ReturnType<typeof copywritingRequest>,
    result: (parsed: unknown, usage: { inputTokens: number; outputTokens: number; model: string }) => Result,
  ): CountedPhase<Result> {
    const counted = {
      model: request.model,
      input: request.input,
      text: request.text,
      tools: [],
      tool_choice: "none" as const,
      truncation: "disabled" as const,
    };
    const generation = {
      ...counted,
      store: false,
      service_tier: controlledTextTier,
      max_output_tokens: request.max_output_tokens,
    } satisfies ResponseCreateParamsNonStreaming;
    let countAttempted = false;
    let generateAttempted = false;
    let countedTokens: number | undefined;
    return {
      maxOutputTokens: request.max_output_tokens,
      async count() {
        if (countAttempted) throw new ApiError(503, "LIVE_TEXT_REQUEST_ALREADY_ATTEMPTED");
        countAttempted = true;
        const response = await client.responses.inputTokens.count(counted);
        if (response.object !== "response.input_tokens" || !validControlledInputTokens(response.input_tokens))
          throw new ApiError(502, "LIVE_TEXT_COUNT_INVALID");
        return countedTokens = response.input_tokens;
      },
      async generate(exactInputTokens) {
        if (countedTokens === undefined || exactInputTokens !== countedTokens)
          throw new ApiError(503, "LIVE_TEXT_COUNT_REQUIRED");
        if (generateAttempted) throw new ApiError(503, "LIVE_TEXT_REQUEST_ALREADY_ATTEMPTED");
        generateAttempted = true;
        const response = await client.responses.parse(generation);
        const usage = response.usage;
        if (response.model !== controlledTextModel || response.service_tier !== controlledTextTier ||
            response.status !== "completed" || !usage ||
            usage.input_tokens !== exactInputTokens || !Number.isSafeInteger(usage.output_tokens) ||
            usage.output_tokens < 0 || usage.output_tokens > request.max_output_tokens)
          throw new ApiError(502, "LIVE_TEXT_USAGE_MISMATCH");

        return result(response.output_parsed, {
          inputTokens: usage.input_tokens,
          outputTokens: usage.output_tokens,
          model: response.model,
        });
      },
    };
  }
  return {
    name: "openai",
    model: controlledTextModel,
    inputRate: 0,
    outputRate: 0,
    async generate() { throw new ApiError(503, "LIVE_TEXT_COUNT_REQUIRED"); },
    countedCampaign(input, ids) {
      return {
        planning: phase(planningRequest(controlledTextModel, input), (selection, usage) => ({ selection, ...usage })),
        copy: phase(copywritingRequest(controlledTextModel, input, ids), (parsed, usage) => ({
          ...usage, copy: validateCopywritingV2(parsed, ids),
        })),
      };
    },
  };
}
