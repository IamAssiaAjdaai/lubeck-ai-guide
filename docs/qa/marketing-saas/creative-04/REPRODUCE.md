# Reproduce Creative-04 offline acceptance

Worktree: `/Users/assia/.codex/worktrees/marketing-creative-01/lubeck-ai-guide`, branch `codex/mkt-creative-01-foundation`, unchanged HEAD `4810ce7986bed93dc8b37ce83c299cb66650db2f`. This sprint is an uncommitted delta over the preserved uncommitted Creative-03 implementation. `SPRINT-DELTA.patch` is the reviewable incremental patch; `SOURCE-SHA256.json` pins its source files. No dependency installation, production connection or new migration is required.

Use only the existing `marketing-creative-01-qa` Docker container, localhost PostgreSQL 55499 and **new** synthetic `marketing_creative_04_qa` / `marketing_creative_04_browser_qa` databases. Its local disposable credentials are the same as Creative-03; never substitute production credentials. The new DBs have already been created/migrated; do not recreate/reset them or run root CITYWALK migrations.

```sh
MARKETING_DATABASE_URL=postgresql://marketing_creative_qa:synthetic_creative_only@127.0.0.1:55499/marketing_creative_04_qa \
 node scripts/marketing-creative-local.mjs migrate
MARKETING_DATABASE_URL=postgresql://marketing_creative_qa:synthetic_creative_only@127.0.0.1:55499/marketing_creative_04_qa \
 node scripts/marketing-creative-local.mjs verify
npm run test:run -- --reporter=json --outputFile=docs/qa/marketing-saas/creative-04/test-evidence/unit-results.json
MARKETING_CREATIVE_TEST_DATABASE_URL=postgresql://marketing_creative_qa:synthetic_creative_only@127.0.0.1:55499/marketing_creative_04_qa \
 MARKETING_CREATIVE_OBSERVATIONS_PATH=docs/qa/marketing-saas/creative-04/updated-acceptance-observations.json \
 npx vitest run --no-file-parallelism apps/marketing-saas-api/src/creative \
 apps/marketing-saas-api/qa-creative-acceptance apps/marketing-saas-api/qa-creative-hardening \
 apps/marketing-saas-api/qa-creative-provider apps/marketing-saas-api/qa-creative-transport \
 --reporter=json --outputFile=docs/qa/marketing-saas/creative-04/test-evidence/creative-integration.json
npm run lint
npx tsc --noEmit -p apps/marketing-saas-api/tsconfig.json
npx tsc --noEmit -p apps/marketing-saas/tsconfig.json
npx tsc --noEmit -p apps/marketing-saas-api/qa-creative-transport/tsconfig.json
npx tsc --noEmit
npx vite build --config apps/marketing-saas/vite.config.ts
npm run db:generate
git diff --check
```

Legacy auth/Pack/offline-service integration uses its unchanged 55498 loopback guard. Temporarily forward **only** loopback 55498 to this same synthetic PostgreSQL 55499 (as in Creative-03 reproduction), then:

```sh
MARKETING_TEST_DATABASE_URL=postgresql://marketing_creative_qa:synthetic_creative_only@127.0.0.1:55498/marketing_creative_04_qa \
 npx vitest run --no-file-parallelism apps/marketing-saas-api/src/auth.integration.test.ts \
 apps/marketing-saas-api/src/packs.integration.test.ts apps/marketing-saas-api/qa/service.integration.test.ts \
 --reporter=json --outputFile=docs/qa/marketing-saas/creative-04/test-evidence/legacy-integration.json
```

Stop only that task-owned forwarder afterward. Root webpack build uses a synthetic build-only secret, localhost URL and unused localhost DB port 55999, as recorded in Creative-03; no DB connection is required. No CITYWALK migrate/verify command is appropriate for this frontend/SaaS transport delta.

```sh
MARKETING_DATABASE_URL=postgresql://marketing_creative_qa:synthetic_creative_only@127.0.0.1:55499/marketing_creative_04_browser_qa \
 node scripts/marketing-creative-local.mjs demo
```

The runner forcibly disables all real image/spend flags and installs the offline network guard. In another terminal:

```sh
MARKETING_BROWSER_ORIGIN=http://127.0.0.1:3168 MARKETING_FULL_JOURNEY=true \
 MARKETING_EVIDENCE_ROOT=docs/qa/marketing-saas/creative-04/journey \
 MARKETING_PRODUCT_EVIDENCE_ROOT=docs/qa/marketing-saas/creative-04/journey/product \
 MARKETING_AUTH_STATE_PATH=/private/tmp/marketing-creative-04-auth.json \
 node scripts/marketing-saas-pilot-smoke.mjs
node scripts/marketing-creative-04-browser.mjs
swift -module-cache-path /private/tmp/creative-04-swift-cache scripts/marketing-creative-02-ocr.swift \
 docs/qa/marketing-saas/creative-04/exports/*.png
node scripts/marketing-creative-04-reconcile.mjs
node scripts/marketing-image-live-experiment.mjs preflight
```

The final preflight must exit 2 / BLOCKED with the proposed manifest. Do not run its `run` mode against a real provider. All HTTP transport tests inject authored fetch responses and synthetic secrets; no live provider behavior is established. Auth state, private baseline backups, `.qa-mail` and Human Review coordinator materials are not deliverable files. Browser journeys create fresh synthetic users and end with owner Creative erasure while preserving v1 content; reuse the pilot setup before repeating the Creative browser script.
