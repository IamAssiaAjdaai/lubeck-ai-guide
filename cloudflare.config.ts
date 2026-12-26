import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  worker: defineWorker({
    name: "citywalk-production",
    entrypoint: "./src/cloudflare/entrypoint.ts",
    compatibilityDate: "2026-10-03",
    compatibilityFlags: ["nodejs_compat"],
    assets: { notFoundHandling: "none" },
    // Custom domains already attached to this Worker in the Cloudflare dashboard.
    // `cf deploy --strict` stops when the config and the Worker disagree, because
    // uploading a config without them would detach the domains and take the site,
    // admin and partner addresses offline. See docs/deployment/STAFF-HOSTS.md.
    // Match the live Worker so `cf deploy --strict` sees no difference. Turning
    // either off is a separate decision: check nothing still uses those URLs.
    workersDev: true,
    previewUrls: true,
    domains: ["getcitywalk.com", "admin.getcitywalk.com", "partner.getcitywalk.com"],
    env: {
      ASSETS: bindings.assets(),
      CITYWALK_CONTENT_SOURCE: bindings.text("database"),
      CITYWALK_MEDIA_STORAGE: bindings.text("s3"),
      CITYWALK_DATABASE_RUNTIME: bindings.text("hyperdrive"),
      CITYWALK_RUNTIME_ENV: bindings.text("production"),
      // admin.<site> and partner.<site>; see docs/deployment/STAFF-HOSTS.md.
      // "available" is the way back.
      CITYWALK_STAFF_HOSTS: bindings.text("primary"),
      CITYWALK_LEGAL_ENTITY_TYPE: bindings.text("individual"),
      CITYWALK_LEGAL_OPERATOR_COUNTRY: bindings.text("Germany"),
      CITYWALK_LEGAL_PUBLICATION_APPROVED: bindings.text("1"),
      // Owner-supplied public identity, kept out of source and build artifacts.
      CITYWALK_LEGAL_OPERATOR_NAME: bindings.secret(),
      CITYWALK_LEGAL_OPERATOR_STREET_ADDRESS: bindings.secret(),
      CITYWALK_LEGAL_OPERATOR_POSTAL_CITY: bindings.secret(),
      CITYWALK_LEGAL_PHONE: bindings.secret(),
      HYPERDRIVE: bindings.hyperdrive({
        id: "390958927c2946be8571ec5282b35ce6",
      }),
      // Preserve the active secret for Node/operational compatibility paths.
      // Worker requests still use the request-scoped Hyperdrive client.
      DATABASE_URL: bindings.secret(),
      BETTER_AUTH_SECRET: bindings.secret(),
      BETTER_AUTH_URL: bindings.secret(),
      RESEND_API_KEY: bindings.secret(),
      // Public sender address. A plain variable in the Cloudflare dashboard.
      CITYWALK_EMAIL_FROM: bindings.text("no-reply@mail.getcitywalk.com"),
      // Public sign-in identifiers (not secrets), already set in the dashboard.
      CITYWALK_APPLE_APP_BUNDLE_IDENTIFIER: bindings.text("com.citywalk.app"),
      CITYWALK_APPLE_KEY_ID: bindings.text("WB9YD63V3F"),
      CITYWALK_APPLE_OAUTH_CLIENT_ID: bindings.text("com.citywalk.app.signin"),
      CITYWALK_APPLE_TEAM_ID: bindings.text("26RHL829H8"),
      CITYWALK_APPLE_PRIVATE_KEY: bindings.secret(),
      CITYWALK_GOOGLE_OAUTH_CLIENT_ID: bindings.text("938984965279-d6gcpoj2bjt75838e6bncfbvjgh55lc0.apps.googleusercontent.com"),
      CITYWALK_MEDIA_S3_ENDPOINT: bindings.secret(),
      CITYWALK_MEDIA_S3_REGION: bindings.secret(),
      CITYWALK_MEDIA_S3_BUCKET: bindings.secret(),
      CITYWALK_MEDIA_S3_ACCESS_KEY_ID: bindings.secret(),
      CITYWALK_MEDIA_S3_SECRET_ACCESS_KEY: bindings.secret(),
      GROQ_API_KEY: bindings.secret(),
      // App links for https://<domain>/open/:city/:slug. Public values, supplied
      // by the owner at deploy time. Dedicated names keep them independent of
      // the Sign in with Apple configuration.
      CITYWALK_APPLE_APP_LINK_TEAM_ID: bindings.secret(),
      CITYWALK_ANDROID_APP_LINK_SHA256_CERT_FINGERPRINTS: bindings.secret(),
      // City Pass purchases; see docs/agent/REVENUECAT.md. Use "none" when no
      // account may use store test purchases.
      COMMERCE_REVENUECAT_WEBHOOK_AUTHORIZATION: bindings.secret(),
      COMMERCE_REVENUECAT_WEBHOOK_SIGNING_SECRET: bindings.secret(),
      COMMERCE_REVENUECAT_SANDBOX_USER_IDS: bindings.secret(),
    },
  }),
});
