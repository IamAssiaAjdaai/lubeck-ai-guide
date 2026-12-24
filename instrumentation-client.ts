import posthog from "posthog-js";

import { getAnalyticsConsent } from "./src/lib/analyticsConsent";
import {
  getBrowserVisitorSessionIdentity,
  getVisitorAnalyticsProperties,
} from "./src/lib/visitorSession";

const projectToken = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
const apiHost = process.env.NEXT_PUBLIC_POSTHOG_HOST;

// Non-essential browser analytics is fail-closed until CITYWALK has an explicit
// first-party grant. Missing configuration or storage access must never block hydration.
if (
  getAnalyticsConsent() === "granted" &&
  projectToken &&
  apiHost &&
  window.location.pathname !== "/account/reset-password"
) {
  posthog.init(projectToken, {
    api_host: apiHost,
    defaults: "2026-01-30",
    autocapture: false,
    capture_pageview: false,
    capture_pageleave: false,
    capture_exceptions: true,
    disable_session_recording: true,
    // Remotely enabled UI loads extra PostHog scripts into CITYWALK pages;
    // keep it off in code so project settings cannot switch it on.
    disable_product_tours: true,
    disable_surveys: true,
    disable_conversations: true,
    persistence: "localStorage",
    request_batching: false,
    respect_dnt: true,
    before_send: (event) => getAnalyticsConsent() === "granted" ? event : null,
    debug: process.env.NODE_ENV === "development",
  });

  try {
    if (posthog.has_opted_out_capturing()) posthog.opt_in_capturing();
    posthog.register(
      getVisitorAnalyticsProperties(getBrowserVisitorSessionIdentity()),
    );
  } catch (error) {
    if (process.env.NODE_ENV === "development") {
      console.warn("Anonymous visitor analytics could not be initialized:", error);
    }
  }
}
