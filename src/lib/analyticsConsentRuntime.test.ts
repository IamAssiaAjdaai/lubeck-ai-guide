import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");

describe("browser analytics consent runtime", () => {
  it("gates PostHog initialization before creating analytics identity", () => {
    const instrumentation = source("instrumentation-client.ts");
    const consentCheck = instrumentation.indexOf('getAnalyticsConsent() === "granted"');
    const init = instrumentation.indexOf("posthog.init");
    const identity = instrumentation.indexOf("getBrowserVisitorSessionIdentity()");

    expect(consentCheck).toBeGreaterThanOrEqual(0);
    expect(init).toBeGreaterThan(consentCheck);
    expect(identity).toBeGreaterThan(init);
  });

  it("keeps remotely enabled PostHog UI off in code", () => {
    const instrumentation = source("instrumentation-client.ts");
    const config = instrumentation.slice(
      instrumentation.indexOf("posthog.init"),
      instrumentation.indexOf("});", instrumentation.indexOf("posthog.init")),
    );

    expect(config).toContain("disable_product_tours: true");
    expect(config).toContain("disable_surveys: true");
    expect(config).toContain("disable_conversations: true");
    // Exception autocapture is loaded as an external script; keep it working.
    expect(config).toContain("capture_exceptions: true");
    expect(config).not.toContain("disable_external_dependency_loading");
  });

  it("gates route and Marketing capture on first-party consent", () => {
    const journey = source("src/components/VisitorJourneyTracker.tsx");
    const marketing = source("src/components/marketing/MarketingLandingTracker.tsx");

    expect(journey).toContain('getAnalyticsConsent() !== "granted"');
    expect(journey.indexOf('getAnalyticsConsent() !== "granted"')).toBeLessThan(
      journey.indexOf("getBrowserVisitorSessionIdentity()"),
    );
    expect(marketing).toContain('getAnalyticsConsent()!=="granted"');
  });

  it("mounts the banner everywhere and the preference control on both privacy pages", () => {
    expect(source("src/app/layout.tsx")).toContain("<AnalyticsConsentBanner />");
    expect(source("src/app/privacy/page.tsx")).toContain("<AnalyticsConsentPreferences />");
    expect(source("src/app/datenschutz/page.tsx")).toContain('<AnalyticsConsentPreferences locale="de" />');
  });
});
