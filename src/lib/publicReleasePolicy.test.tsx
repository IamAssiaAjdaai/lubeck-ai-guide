import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/server", () => ({ getAuth: vi.fn(() => { throw new Error("No authentication call allowed"); }) }));
import { POST as checkout } from "@/app/api/commerce/checkout/route";
import { POST as guide } from "@/app/api/guide/route";
import { getGuideEligibility } from "@/lib/guideEligibility.server";
import { isPublicAiEnabled } from "@/lib/publicReleasePolicy";
import { CommerceCheckoutButton } from "@/components/commerce/CommerceCheckoutButton";
import { createStripeProvider } from "@/lib/commerce/stripeProvider.server";

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); cleanup(); });
describe("native-only release safeguards", () => {
  it("rejects checkout without authentication, database or provider work", async () => {
    const response = await checkout();
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "WEB_CHECKOUT_DISABLED" });
    expect(response.headers.get("cache-control")).toBe("no-store");
  });
  it.each(["sk_test_synthetic", "sk_live_synthetic"])("prevents provider checkout for %s", async secretKey => {
    const network = vi.fn(() => { throw new Error("No provider network allowed"); });
    vi.stubGlobal("fetch", network);
    const provider = createStripeProvider({ STRIPE_SECRET_KEY: secretKey });
    await expect(provider.createCheckout({ orderId: "synthetic", providerPriceId: "synthetic", customerEmail: "test@example.invalid", locale: "en", successUrl: "https://example.invalid", cancelUrl: "https://example.invalid" })).rejects.toThrow("Web checkout is disabled");
    expect(network).not.toHaveBeenCalled();
  });
  it("does not render a clickable Web checkout", () => {
    render(<CommerceCheckoutButton priceId={1} locale="en" label="Buy" loadingLabel="Loading" errorLabel="Error" />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByText(/only in the CITYWALK iOS and Android apps/)).toBeDefined();
  });
  it("reports public guide ineligibility without reading content", async () => {
    const listVerifiedChunks = vi.fn();
    expect(await getGuideEligibility({ citySlug: "lubeck", placeSlug: "holstentor", source: "code", provider: { listVerifiedChunks } as never })).toBe(false);
    expect(listVerifiedChunks).not.toHaveBeenCalled();
  });
  it("keeps public AI off even if an environment flag is supplied", async () => {
    vi.stubEnv("CITYWALK_AI_GUIDE_ENABLED", "true");
    const body = vi.fn(() => { throw new Error("Must reject before parsing"); });
    expect(isPublicAiEnabled()).toBe(false);
    const response = await guide({ json: body } as unknown as Request);
    expect(response.status).toBe(503);
    expect(body).not.toHaveBeenCalled();
  });
});
