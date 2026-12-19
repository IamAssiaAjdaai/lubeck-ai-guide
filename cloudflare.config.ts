import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  worker: defineWorker({
    name: "citywalk-production",
    entrypoint: "./src/cloudflare/entrypoint.ts",
    compatibilityDate: "2026-10-03",
    compatibilityFlags: ["nodejs_compat"],
    assets: { notFoundHandling: "none" },
    env: {
      ASSETS: bindings.assets(),
      CITYWALK_CONTENT_SOURCE: bindings.text("database"),
      CITYWALK_MEDIA_STORAGE: bindings.text("s3"),
      CITYWALK_DATABASE_RUNTIME: bindings.text("hyperdrive"),
      CITYWALK_RUNTIME_ENV: bindings.text("production"),
      // admin.<site> and partner.<site>; see docs/deployment/STAFF-HOSTS.md
      // before changing this to "primary".
      CITYWALK_STAFF_HOSTS: bindings.text("available"),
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
      CITYWALK_EMAIL_FROM: bindings.secret(),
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
    },
  }),
});
