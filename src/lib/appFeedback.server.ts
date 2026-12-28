import "server-only";

import { getDb } from "@/db/client";
import { appFeedbackTable } from "@/db/feedbackSchema";
import { consumeDatabaseRateLimit } from "@/lib/databaseRateLimit.server";

export const feedbackAreas = ["walk_plan", "map", "guide", "places", "city_pass", "other"] as const;
export type FeedbackArea = (typeof feedbackAreas)[number];

export const FEEDBACK_MESSAGE_MAX = 2_000;
const BODY_MAX_BYTES = 8 * 1_024;
const token = /^[A-Za-z0-9][A-Za-z0-9._:/() -]{0,63}$/;
const localePattern = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$/;
const platforms = new Set(["ios", "android", "web"]);

export type FeedbackInput = Readonly<{
  area: FeedbackArea;
  rating: number | null;
  message: string;
  locale: string | null;
  screen: string | null;
  appVersion: string | null;
  platform: string | null;
}>;

/** Returns the clean input, or undefined when anything is off. Unknown keys are dropped. */
export function parseFeedback(body: unknown): FeedbackInput | undefined {
  if (!body || typeof body !== "object" || Array.isArray(body)) return undefined;
  const input = body as Record<string, unknown>;
  if (typeof input.area !== "string" || !(feedbackAreas as readonly string[]).includes(input.area)) return undefined;
  if (typeof input.message !== "string") return undefined;
  const message = input.message.trim();
  if (message.length < 1 || message.length > FEEDBACK_MESSAGE_MAX) return undefined;
  let rating: number | null = null;
  if (input.rating !== undefined && input.rating !== null) {
    if (!Number.isInteger(input.rating) || (input.rating as number) < 1 || (input.rating as number) > 5) return undefined;
    rating = input.rating as number;
  }
  const optional = (value: unknown, pattern: RegExp) => {
    if (value === undefined || value === null) return null;
    if (typeof value !== "string" || !pattern.test(value)) throw new Error("INVALID_FEEDBACK");
    return value;
  };
  try {
    const platform = optional(input.platform, /^[a-z]{2,10}$/);
    if (platform !== null && !platforms.has(platform)) return undefined;
    return {
      area: input.area as FeedbackArea,
      rating,
      message,
      locale: optional(input.locale, localePattern),
      screen: optional(input.screen, token),
      appVersion: optional(input.appVersion, token),
      platform,
    };
  } catch {
    return undefined;
  }
}

export async function readFeedbackBody(request: Request): Promise<unknown | undefined> {
  const text = await request.text();
  if (new TextEncoder().encode(text).length > BODY_MAX_BYTES) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

export function feedbackRateLimit(identifier: string) {
  return consumeDatabaseRateLimit({
    scope: "citywalk-app-feedback",
    identifier,
    maxRequests: 5,
    windowMs: 10 * 60 * 1_000,
  });
}

export async function storeFeedback(input: FeedbackInput) {
  await getDb().insert(appFeedbackTable).values(input);
}
