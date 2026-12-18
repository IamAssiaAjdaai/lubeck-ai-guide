import { consumeDatabaseRateLimit } from "@/lib/databaseRateLimit.server";

const MINUTE_MS = 60 * 1_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

export const aiGuideRateLimit = {
  limit(identifier: string) {
    return consumeDatabaseRateLimit({
      scope: "citywalk-ai-guide-abuse",
      identifier,
      maxRequests: 10,
      windowMs: 10 * MINUTE_MS,
    });
  },
};

/** Partner places (#499): visitors of one museum or hotel share its Wi-Fi address. */
export const partnerGuideRateLimit = {
  limit(identifier: string) {
    return consumeDatabaseRateLimit({
      scope: "citywalk-ai-guide-abuse-partner",
      identifier,
      maxRequests: 60,
      windowMs: 10 * MINUTE_MS,
    });
  },
};

export function getAiGuideDailyRateLimit(
  tier: "free" | "premium" | "partner",
  maxRequests: number,
) {
  if (!Number.isSafeInteger(maxRequests) || maxRequests <= 0) {
    throw new Error("INVALID_GUIDE_ALLOWANCE");
  }

  return {
    limit(identifier: string, request?: Readonly<{ id: string; digest: string }>) {
      return consumeDatabaseRateLimit({
        scope: `citywalk-ai-${tier}-${maxRequests}-daily`,
        identifier,
        maxRequests,
        windowMs: DAY_MS,
      refundable: true,
      request,
      });
    },
  };
}
