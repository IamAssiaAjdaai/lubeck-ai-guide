# Reproduce Creative-02 offline QA

Use branch `codex/mkt-creative-01-foundation` in the existing managed worktree. Reviewed HEAD is `4810ce7986bed93dc8b37ce83c299cb66650db2f`; implementation is deliberately uncommitted. Preserve all other worktrees and Human Review materials. Installed dependencies are reused; no provider credentials or browser download is needed.

The isolated local container `marketing-creative-01-qa` listens at 127.0.0.1:55499. This sprint uses a **new database** `marketing_creative_02_qa`, not the earlier 01 database. The disposable synthetic DB credentials below are not provider credentials. Do not use CITYWALK port 5432, production databases or remote storage.

```sh
export MARKETING_DATABASE_URL=postgresql://marketing_creative_qa:synthetic_creative_only@127.0.0.1:55499/marketing_creative_02_qa
node scripts/marketing-creative-local.mjs migrate
node scripts/marketing-creative-local.mjs verify
node scripts/marketing-creative-local.mjs demo
```

The explicit demo runner forces local auth/mail sink, Creative QA on, AI off, and imports the non-loopback network guard. Default application Creative QA remains off. If restarting, repeat authentication; the runner creates a new synthetic auth secret. Do not publish private `/private/tmp` auth state or `.qa-mail` links.

```sh
npm run test:run -- --reporter=json --outputFile=docs/qa/marketing-saas/creative-02/test-evidence/unit-results.json
MARKETING_CREATIVE_TEST_DATABASE_URL="$MARKETING_DATABASE_URL" npx vitest run \
  apps/marketing-saas-api/src/creative/creative.test.ts \
  apps/marketing-saas-api/qa-creative-acceptance \
  apps/marketing-saas-api/qa-creative-hardening \
  --reporter=json --outputFile=docs/qa/marketing-saas/creative-02/test-evidence/creative-integration.json
npm run lint
npx tsc --noEmit -p apps/marketing-saas-api/tsconfig.json
npx tsc --noEmit -p apps/marketing-saas/tsconfig.json
npx tsc --noEmit -p apps/marketing-saas-api/qa-creative-acceptance/tsconfig.json
npx tsc --noEmit -p apps/marketing-saas-api/qa-creative-hardening/tsconfig.json
npx vite build --config apps/marketing-saas/vite.config.ts
```

The unchanged legacy integration harness pins loopback port 55498. A temporary loopback forwarder routes only that port to the same synthetic PostgreSQL container (stop the forwarder afterward):

```sh
node -e 'const net=require("node:net");net.createServer(c=>{const u=net.connect({host:"127.0.0.1",port:55499});c.pipe(u).pipe(c);u.on("error",()=>c.destroy());c.on("error",()=>u.destroy());}).listen(55498,"127.0.0.1");'
MARKETING_TEST_DATABASE_URL=postgresql://marketing_creative_qa:synthetic_creative_only@127.0.0.1:55498/marketing_creative_02_qa \
 npx vitest run --no-file-parallelism apps/marketing-saas-api/src/auth.integration.test.ts \
 apps/marketing-saas-api/src/packs.integration.test.ts apps/marketing-saas-api/qa/service.integration.test.ts \
 --reporter=json --outputFile=docs/qa/marketing-saas/creative-02/test-evidence/legacy-integration.json
```

Root build used synthetic build-only values and no running database at that address:

```sh
BETTER_AUTH_SECRET=synthetic-build-only-secret-at-least-32-characters \
 BETTER_AUTH_URL=http://localhost:3000 \
 DATABASE_URL=postgresql://build_only:synthetic@127.0.0.1:55999/citywalk_build \
 npm run build -- --webpack
npx tsc --noEmit
npm run db:generate
```

No migration drift was generated. No CITYWALK `db:migrate`/`db:verify` was run: only the affected, isolated SaaS migrations and verifier were used. The existing five SaaS migration files were unchanged.

```sh
MARKETING_BROWSER_ORIGIN=http://127.0.0.1:3168 MARKETING_FULL_JOURNEY=true \
 MARKETING_EVIDENCE_ROOT=docs/qa/marketing-saas/creative-02/journey \
 MARKETING_PRODUCT_EVIDENCE_ROOT=docs/qa/marketing-saas/creative-02/journey/product \
 MARKETING_AUTH_STATE_PATH=/private/tmp/marketing-creative-02-auth.json \
 node scripts/marketing-saas-pilot-smoke.mjs
node scripts/marketing-creative-02-browser.mjs
node --import ./scripts/marketing-creative-offline-guard.mjs --conditions=react-server --import tsx scripts/marketing-creative-02-pixels.mjs
swift -module-cache-path /private/tmp/creative-02-swift-cache scripts/marketing-creative-02-ocr.swift \
 docs/qa/marketing-saas/creative-02/standalone-png/*.png \
 docs/qa/marketing-saas/creative-02/exports/*.png \
 > docs/qa/marketing-saas/creative-02/standalone-png/ocr-results.json
node scripts/marketing-creative-02-reconcile.mjs
node scripts/marketing-creative-local.mjs sweep
node scripts/marketing-creative-local.mjs sweep
```

OCR uses local macOS Vision on decoded PNG pixels, not a network/provider or metadata assertion. It requires macOS/Swift/Vision; elsewhere inspect the saved PNGs manually or supply an offline OCR equivalent. It verifies disclosure text across all three aspect ratios and both fonts, plus actual browser downloads. No human copy-quality score or usability timing is inferred from OCR/browser tests.

The new hardening suite is separate from the unchanged original 28 Creative cases. Four 01A probes remain a separate suite; two were updated from defect characterization to corrected fail-closed expectations. Their **old evidence and reports remain unchanged**. Full-suite skips are explicit database gates; dedicated integration runs execute Creative and affected legacy cases.

Preservation audit uses private pre-sprint hash manifests (not public review bundles):

```sh
node scripts/marketing-creative-02-preserve.mjs /private/tmp/mkt-creative-02-before.json \
 /private/tmp/mkt-creative-01-protected-acceptance.json \
 /Users/assia/.codex/worktrees/marketing-product-acceptance/lubeck-ai-guide
git diff --check
```
