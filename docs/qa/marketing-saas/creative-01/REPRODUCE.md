# Reproduce Creative Foundation QA

Use the isolated `codex/mkt-creative-01-foundation` worktree and its installed dependencies. No `.env` copy or production credential is required. Do not use CITYWALK port 5432, a production DB, remote storage or a real email service.

## Synthetic environment

If this task's container already exists, start it; otherwise create only this new container:

```sh
docker run -d --name marketing-creative-01-qa \
  -p 127.0.0.1:55499:5432 \
  -e POSTGRES_USER=marketing_creative_qa \
  -e POSTGRES_PASSWORD=synthetic_creative_only \
  -e POSTGRES_DB=marketing_creative_01_qa postgres:17-alpine
node scripts/marketing-creative-local.mjs migrate
node scripts/marketing-creative-local.mjs demo
```

The password above is a disposable synthetic QA value, not a real credential. The runner forces demo mode, AI disabled, the creative flag enabled only locally, API 3169/UI 3168, local file email sink and a fresh local auth secret. Restart invalidates old QA sessions; repeat the synthetic browser setup. The default app keeps Creative QA disabled. The network guard blocks non-loopback fetch/HTTP/socket destinations even with an inherited API key; new creative modules contain no SDK or live transport.

## Tests and builds

```sh
npm run test:run
MARKETING_CREATIVE_TEST_DATABASE_URL=postgresql://marketing_creative_qa:synthetic_creative_only@127.0.0.1:55499/marketing_creative_01_qa \
  npx vitest run apps/marketing-saas-api/src/creative/creative.test.ts
npm run lint
npx tsc --noEmit -p apps/marketing-saas-api/tsconfig.json
npx tsc --noEmit -p apps/marketing-saas/tsconfig.json
npx vite build --config apps/marketing-saas/vite.config.ts
node scripts/marketing-creative-local.mjs verify
node scripts/marketing-creative-local.mjs sweep
```

The unchanged legacy offline integration harness pins port 55498. For this run a temporary **loopback-only forwarder** routed 55498 to the new container's 55499. The stopped older Marketing container was not started, and its databases were not used. In a separate terminal:

```sh
node -e 'const net=require("node:net"); net.createServer(c=>{const u=net.connect({host:"127.0.0.1",port:55499});c.pipe(u).pipe(c);u.on("error",()=>c.destroy());c.on("error",()=>u.destroy());}).listen(55498,"127.0.0.1");'
```

Then run against the same new DB:

```sh
MARKETING_TEST_DATABASE_URL=postgresql://marketing_creative_qa:synthetic_creative_only@127.0.0.1:55498/marketing_creative_01_qa npm run marketing:test:integration
```

Root Next build used synthetic build-only variables and `npm run build -- --webpack`. Root `npx tsc --noEmit` ran after route type generation; it initially lacked `PageProps`/`LayoutProps` in the new worktree and passed after build. `npm run db:generate` reported no schema changes. Root CITYWALK `db:migrate`/`db:verify` were not run on any CITYWALK database; this subsystem uses the explicit SaaS migrator/verifier above.

## Browser journeys and screenshots

Chrome is installed locally. The bundled Playwright 1248 browser was absent, so no browser was downloaded. Auth state is private (0600) in `/private/tmp`, never in review artifacts. Local signup here creates synthetic QA identities only; it does not enable public registrations.

```sh
MARKETING_BROWSER_ORIGIN=http://127.0.0.1:3168 \
MARKETING_BROWSER_CHANNEL=chrome MARKETING_FULL_JOURNEY=true \
MARKETING_AUTH_STATE_PATH=/private/tmp/marketing-creative-auth.json \
MARKETING_EVIDENCE_ROOT=docs/qa/marketing-saas/creative-01/browser \
MARKETING_PRODUCT_EVIDENCE_ROOT=docs/qa/marketing-saas/creative-01/product \
node scripts/marketing-saas-pilot-smoke.mjs
node scripts/marketing-creative-browser.mjs
```

The first command exercises the existing intake → confirmed facts → Pack → editing → immutable versions → manual Markdown/clipboard export journey. The second uses that synthetic identity to upload and review a generated QA logo, save the kit, create/review/attach/export an illustration, verify its pixel hash and metadata, reject bad uploads/private access, invalidate approval with a saved text edit, and capture actual screenshots at 1440/768/390/375px. Browser requests outside the local origin are blocked and reported. It runs axe at all four widths; this is automated accessibility evidence, not a full manual audit.

See `browser-results.json`, `screenshots/`, `exports/`, `test-evidence/` and `IMPLEMENTATION-REPORT.md`. Screenshots are actual app renders, not design mockups. The image itself is an authored procedural mock; video results are manifest fixtures only. No human scores or elapsed usability timings are claimed.
