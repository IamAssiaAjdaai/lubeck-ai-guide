import "server-only";
import { getPublicSession } from "@/lib/auth/publicSession.server";
import { hasVerifiedGuideEntitlement } from "@/lib/guideEntitlement.server";
import { consumeDatabaseRateLimit, inspectDatabaseRateLimit } from "@/lib/databaseRateLimit.server";

const DAY = 86_400_000;
export class GuideAccessError extends Error {
  constructor(readonly status: number, readonly code: string) { super(code); }
}
export function guideApproval() {
  const raw = process.env.CITYWALK_PAID_GUIDE_DAILY_REQUEST_BUDGET ?? "";
  const budget = /^\d+$/.test(raw) ? Number(raw) : 0;
  if (process.env.CITYWALK_PAID_GUIDE_ENABLED !== "true" ||
      process.env.CITYWALK_GUIDE_PROVIDER_APPROVED !== "true" ||
      !process.env.GROQ_API_KEY?.trim() ||
      !Number.isSafeInteger(budget) || budget < 1 || budget > 1000) {
    throw new GuideAccessError(503, "GUIDE_NOT_APPROVED");
  }
  return budget;
}
const accountBudget = (userId: string) => ({ scope: "citywalk-paid-guide-account-daily", identifier: userId, maxRequests: 20, windowMs: DAY });
const deploymentBudget = (budget: number) => ({ scope: "citywalk-paid-guide-deployment-daily", identifier: "all", maxRequests: budget, windowMs: DAY });

/** Shared capability, not native attestation. Only verified server identities/grants authorize. */
export async function authorizeGuide(request: Request, citySlug: string) {
  const budget = guideApproval();
  const session = await getPublicSession(request.headers);
  if (!session?.user.id) throw new GuideAccessError(401, "AUTHENTICATION_REQUIRED");
  const userId = session.user.id;
  const expected = request.headers.get("X-Citywalk-Account");
  if (expected && expected !== userId) throw new GuideAccessError(403, "ACCOUNT_CONFLICT");
  if (!await hasVerifiedGuideEntitlement(userId, citySlug)) throw new GuideAccessError(403, "PAID_GUIDE_REQUIRED");
  // Advisory availability only. POST atomically consumes each shared counter below.
  for (const input of [
    { scope: "citywalk-ai-guide-abuse", identifier: userId, maxRequests: 10, windowMs: 600_000 },
    accountBudget(userId), deploymentBudget(budget),
  ]) {
    if (!(await inspectDatabaseRateLimit(input)).success) throw new GuideAccessError(429, "GUIDE_BUDGET_EXHAUSTED");
  }
  return { userId, budget };
}

export async function reserveGuideBudget(access: { userId: string; budget: number }) {
  // Reserve pessimistically: failures/retries are never refunded; at most two bounded
  // completions per request, SDK transport retries disabled by the caller.
  const account = await consumeDatabaseRateLimit(accountBudget(access.userId));
  if (!account.success) return { ...account, tier: "premium" as const };
  const global = await consumeDatabaseRateLimit(deploymentBudget(access.budget));
  if (!global.success) return { ...global, tier: "premium" as const };
  return { ...account, tier: "premium" as const };
}
