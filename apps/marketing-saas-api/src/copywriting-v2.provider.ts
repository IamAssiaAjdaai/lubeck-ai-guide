import "server-only";
import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import {
  copywritingV2Schema,
  validateCopywritingV2,
  type PackInput,
  type CopywritingV2,
} from "./pack.contract";
import { copywritingMessages } from "./copywriting-v2.prompt";

export const maxCopywritingOutputTokens = 1800;
export function copywritingRequest(model: string, input: PackInput, themeFactIds: readonly string[]) {
  return {
    model,
    input: copywritingMessages(input, themeFactIds),
    text: { format: zodTextFormat(copywritingV2Schema, "marketing_copywriting_v2") },
    max_output_tokens: maxCopywritingOutputTokens,
    store: false as const,
  };
}

export type CopywritingV2Result = {
  copy: CopywritingV2;
  model: string;
  inputTokens: number;
  outputTokens: number;
};

export function createCopywritingV2Provider(
  env: Record<string, string | undefined> = process.env,
) {
  if (
    env.MARKETING_AI_ENABLED !== "true" ||
    env.MARKETING_COPYWRITING_V2_ENABLED !== "true" ||
    !env.OPENAI_API_KEY ||
    !env.MARKETING_OPENAI_MODEL
  ) {
    throw new Error("COPYWRITING_V2_DISABLED");
  }

  const client = new OpenAI({
    apiKey: env.OPENAI_API_KEY,
    baseURL: "https://api.openai.com/v1",
    timeout: 20000,
    maxRetries: 0,
  });

  return {
    async generate(
      input: PackInput,
      themeFactIds: readonly string[],
    ): Promise<CopywritingV2Result> {
      const response = await client.responses.parse(
        copywritingRequest(env.MARKETING_OPENAI_MODEL!, input, themeFactIds),
      );

      if (!response.output_parsed) {
        throw new Error("COPYWRITING_V2_EMPTY_OUTPUT");
      }

      const usage = response.usage;
      if (
        !usage ||
        !Number.isSafeInteger(usage.input_tokens) ||
        usage.input_tokens <= 0 ||
        !Number.isSafeInteger(usage.output_tokens) ||
        usage.output_tokens < 0
      ) {
        throw new Error("COPYWRITING_V2_USAGE_UNKNOWN");
      }

      return {
        copy: validateCopywritingV2(
          response.output_parsed,
          themeFactIds,
        ),
        model: response.model,
        inputTokens: usage.input_tokens,
        outputTokens: usage.output_tokens,
      };
    },
  };
}
