# Reproduce Creative-03 offline QA

Use branch `codex/mkt-creative-01-foundation` in the existing managed worktree. Reviewed HEAD is `4810ce7986bed93dc8b37ce83c299cb66650db2f`; implementation is deliberately uncommitted. Preserve all other worktrees and Human Review materials. Installed dependencies are reused; no provider credentials or browser download is needed.

The isolated local container `marketing-creative-01-qa` listens at 127.0.0.1:55499. This sprint uses a **new database** `marketing_creative_03_qa`, not the earlier 01 database. The disposable synthetic DB credentials below are not provider credentials. Do not use CITYWALK port 5432, production databases or remote storage.

```sh
export MARKETING_DATABASE_URL=postgresql://marketing_creative_qa:synthetic_creative_only@127.0.0.1:55499/marketing_creative_03_qa
node scripts/marketing-creative-local.mjs migrate
node scripts/marketing-creative-local.mjs verify
MARKETING_DATABASE_URL=postgresql://marketing_creative_qa:synthetic_creative_only@127.0.0.1:55499/marketing_creative_03_browser_qa node scripts/marketing-creative-local.mjs migrate
MARKETING_DATABASE_URL=postgresql://marketing_creative_qa:synthetic_creative_only@127.0.0.1:55499/marketing_creative_03_browser_qa node scripts/marketing-creative-local.mjs demo
```

The explicit demo runner forces local auth/mail sink, Creative QA on, AI off, and imports the non-loopback network guard. Default application Creative QA remains off. If restarting, repeat authentication; the runner creates a new synthetic auth secret. Do not publish private `/private/tmp` auth state or `.qa-mail` links.

```sh
npm run test:run -- --reporter=json --outputFile=docs/qa/marketing-saas/creative-03/test-evidence/unit-results.json
MARKETING_CREATIVE_TEST_DATABASE_URL="$MARKETING_DATABASE_URL" MARKETING_CREATIVE_OBSERVATIONS_PATH=docs/qa/marketing-saas/creative-03/updated-acceptance-observations.json npx vitest run --no-file-parallelism \
  apps/marketing-saas-api/src/creative/creative.test.ts \
  apps/marketing-saas-api/qa-creative-acceptance \
  apps/marketing-saas-api/qa-creative-hardening apps/marketing-saas-api/qa-creative-provider \
  --reporter=json --outputFile=docs/qa/marketing-saas/creative-03/test-evidence/creative-integration.json
npm run lint
npx tsc --noEmit -p apps/marketing-saas-api/tsconfig.json
npx tsc --noEmit -p apps/marketing-saas/tsconfig.json
npx tsc --noEmit -p apps/marketing-saas-api/qa-creative-acceptance/tsconfig.json
npx tsc --noEmit -p apps/marketing-saas-api/qa-creative-hardening/tsconfig.json
npx tsc --noEmit -p apps/marketing-saas-api/qa-creative-provider/tsconfig.json
npx vite build --config apps/marketing-saas/vite.config.ts
```

The unchanged legacy integration harness pins loopback port 55498. A temporary loopback forwarder routes only that port to the same synthetic PostgreSQL container (stop the forwarder afterward):

```sh
node -e 'const net=require("node:net");net.createServer(c=>{const u=net.connect({host:"127.0.0.1",port:55499});c.pipe(u).pipe(c);u.on("error",()=>c.destroy());c.on("error",()=>u.destroy());}).listen(55498,"127.0.0.1");'
MARKETING_TEST_DATABASE_URL=postgresql://marketing_creative_qa:synthetic_creative_only@127.0.0.1:55498/marketing_creative_03_qa \
 npx vitest run --no-file-parallelism apps/marketing-saas-api/src/auth.integration.test.ts \
 apps/marketing-saas-api/src/packs.integration.test.ts apps/marketing-saas-api/qa/service.integration.test.ts \
 --reporter=json --outputFile=docs/qa/marketing-saas/creative-03/test-evidence/legacy-integration.json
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

No migration drift was generated. No CITYWALK `db:migrate`/`db:verify` was run: only the affected, isolated SaaS migrations and verifier were used. The earlier five SaaS migration files were unchanged; the sixth is the new local Creative privacy migration.

```sh
MARKETING_BROWSER_ORIGIN=http://127.0.0.1:3168 MARKETING_FULL_JOURNEY=true \
 MARKETING_EVIDENCE_ROOT=docs/qa/marketing-saas/creative-03/journey \
 MARKETING_PRODUCT_EVIDENCE_ROOT=docs/qa/marketing-saas/creative-03/journey/product \
 MARKETING_AUTH_STATE_PATH=/private/tmp/marketing-creative-03-auth.json \
 node scripts/marketing-saas-pilot-smoke.mjs
node scripts/marketing-creative-03-browser.mjs
swift -module-cache-path /private/tmp/creative-03-swift-cache scripts/marketing-creative-02-ocr.swift \
 docs/qa/marketing-saas/creative-03/exports/*.png \
 > docs/qa/marketing-saas/creative-03/png-ocr-results.json
node scripts/marketing-creative-03-reconcile.mjs
node scripts/marketing-creative-local.mjs sweep
node scripts/marketing-creative-local.mjs sweep
```

OCR uses local macOS Vision on decoded PNG pixels, not a network/provider or metadata assertion. It requires macOS/Swift/Vision; elsewhere inspect the saved PNGs manually or supply an offline OCR equivalent. It verifies disclosure in the actual browser downloads; prior all-ratio/font pixel evidence remains unchanged in Creative-02. No human copy-quality score or usability timing is inferred from OCR/browser tests.

The earlier hardening suite is separate from the unchanged original 28 Creative cases. Four 01A probes remain a separate suite; two were updated from defect characterization to corrected fail-closed expectations. Their **old evidence and reports remain unchanged**. Full-suite skips are explicit database gates; dedicated integration runs execute Creative and affected legacy cases.

Preservation audit uses private pre-sprint hash manifests (not public review bundles):

```sh
node scripts/marketing-creative-03-preserve.mjs /private/tmp/mkt-creative-03-before.json \
 /private/tmp/mkt-creative-01-protected-acceptance.json \
 /Users/assia/.codex/worktrees/marketing-product-acceptance/lubeck-ai-guide
git diff --check
```

## New privacy and adapter coverage

The new `qa-creative-provider` directory has portable wire-contract tests and database integration tests, separate from the historical 48 Creative cases. All fixture images/responses are authored mocks. No real HTTP transport is available. `MARKETING_CREATIVE_KILL_SWITCH=true` blocks image admission/execution for every tenant in the local server; the explicit runner sets false only for procedural mocks. Model/credential/network markers are checked out of the frontend build.

Create the two new databases once on the task-owned loopback PostgreSQL container if absent; never reset existing databases. Apply local migrations to both with the explicit URL. Keep the integration URL and browser URL separate. Do not run the new privacy migration or sweeps against earlier QA databases as part of this sprint. The earlier baseline reproduction scripts/reports remain preserved.

The final browser harness uses fresh synthetic accounts from the full pilot smoke and ends with explicit owner Creative erasure. Re-run the full pilot smoke before reusing a prior erased project's auth state. Local verification emails stay in `.qa-mail`; never distribute their links or `/private/tmp` auth files.
