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

/**
 * Daily caps on free and partner AI Guide questions that a caller cannot reset
 * by choosing a new visitor ID: one per network address and one for everybody.
 * Paid travelers are limited per account and never counted here.
 */
export const GUIDE_DAILY_ABUSE_LIMITS = Object.freeze({
  perIp: 50,
  /** Visitors of one museum or hotel share its Wi-Fi address (#499). */
  perIpPartner: 300,
  global: 2_000,
});

export const aiGuideIpDailyRateLimit = {
  limit(identifier: string) {
    return consumeDatabaseRateLimit({
      scope: "citywalk-ai-guide-ip-daily",
      identifier,
      maxRequests: GUIDE_DAILY_ABUSE_LIMITS.perIp,
      windowMs: DAY_MS,
    });
  },
};

export const partnerGuideIpDailyRateLimit = {
  limit(identifier: string) {
    return consumeDatabaseRateLimit({
      scope: "citywalk-ai-guide-ip-daily-partner",
      identifier,
      maxRequests: GUIDE_DAILY_ABUSE_LIMITS.perIpPartner,
      windowMs: DAY_MS,
    });
  },
};

export const aiGuideGlobalDailyRateLimit = {
  limit() {
    return consumeDatabaseRateLimit({
      scope: "citywalk-ai-guide-global-daily",
      identifier: "all",
      maxRequests: GUIDE_DAILY_ABUSE_LIMITS.global,
      windowMs: DAY_MS,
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
