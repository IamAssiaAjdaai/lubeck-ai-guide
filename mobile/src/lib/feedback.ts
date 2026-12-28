import { citywalkApi } from "./api/instance";

export const FEEDBACK_AREAS = ["walk_plan", "map", "guide", "places", "city_pass", "other"] as const;
export type FeedbackArea = (typeof FEEDBACK_AREAS)[number];
export const FEEDBACK_MESSAGE_MAX = 2000;

export type FeedbackDraft = Readonly<{
  area: FeedbackArea;
  rating: number | null;
  message: string;
  locale: string;
  /** Only sent when the traveler keeps "include the screen I was on" ticked. */
  context: Readonly<{ screen: string; appVersion: string; platform: "ios" | "android" | "web" }> | null;
}>;

export type FeedbackResult = "sent" | "too-many" | "failed";

/** Builds the exact JSON body: nothing about the traveler beyond what is listed here. */
export function feedbackBody(draft: FeedbackDraft) {
  return {
    area: draft.area,
    ...(draft.rating ? { rating: draft.rating } : {}),
    message: draft.message.trim(),
    locale: draft.locale,
    ...(draft.context
      ? { screen: draft.context.screen, appVersion: draft.context.appVersion, platform: draft.context.platform }
      : {}),
  };
}

export async function sendFeedback(
  draft: FeedbackDraft,
  fetchImpl: typeof fetch = fetch,
): Promise<FeedbackResult> {
  try {
    const response = await fetchImpl(new URL("/api/feedback", citywalkApi.origin), {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(feedbackBody(draft)),
      credentials: "omit",
    });
    if (response.status === 201) return "sent";
    if (response.status === 429) return "too-many";
    return "failed";
  } catch {
    return "failed";
  }
}
