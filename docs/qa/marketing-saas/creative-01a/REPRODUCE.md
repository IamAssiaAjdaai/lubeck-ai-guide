# Reproduce the focused audit

Work in `/Users/assia/.codex/worktrees/marketing-creative-01/lubeck-ai-guide`, branch `codex/mkt-creative-01-foundation`. Use only the existing synthetic Marketing QA DB at loopback port 55499, database `marketing_creative_01_qa`. Do not point commands at CITYWALK 5432 or a remote database. No credential/provider setup is required.

The current QA runner is `node scripts/marketing-creative-local.mjs demo` (UI/API 3168/3169). Start it only if those task-owned ports are free. It enforces demo mode and non-loopback network denial. Local verification emails go to `.qa-mail`, never a real mailbox. Restarting the runner changes its synthetic session secret; repeat browser setup afterward. Existing Creative artifacts are preserved; this audit uses a distinct folder and private auth-state file.

```sh
npm run test:run -- --reporter=json --outputFile=docs/qa/marketing-saas/creative-01a/test-evidence/creative-full.json
```

To reproduce the exact historical 1,625/179 inventory, exclude the four newly added audit cases using `--exclude 'apps/marketing-saas-api/qa-creative-acceptance/**'`. Without that exclusion they are additional skipped DB-gated cases unless their explicit DB flag is set. The recorded Creative inventory was captured before their creation.

Run the Human Review suite read-only in its own worktree; send its report to the Creative audit folder:

```sh
npm run test:run -- --reporter=json --outputFile=/Users/assia/.codex/worktrees/marketing-creative-01/lubeck-ai-guide/docs/qa/marketing-saas/creative-01a/test-evidence/human-full.json
```

Then, back in Creative:

```sh
node scripts/marketing-creative-01a-reconcile.mjs
MARKETING_CREATIVE_TEST_DATABASE_URL=postgresql://marketing_creative_qa:synthetic_creative_only@127.0.0.1:55499/marketing_creative_01_qa \
  npx vitest run apps/marketing-saas-api/src/creative/creative.test.ts apps/marketing-saas-api/qa-creative-acceptance
npx tsc --noEmit -p apps/marketing-saas-api/qa-creative-acceptance/tsconfig.json
npx eslint apps/marketing-saas-api/qa-creative-acceptance scripts/marketing-creative-01a-browser.mjs scripts/marketing-creative-01a-reconcile.mjs
node scripts/marketing-creative-local.mjs verify
```

The DB password shown is a disposable synthetic local test value. No API key or real-provider environment is used. Test fixtures create new synthetic identities/projects and private temporary files. The source-integrity probe intentionally replaces a file it created, not a pre-existing app/user asset. Characterization output is `independent-observations.json`; inspect the F1/F2 observations even when test execution is green.

```sh
MARKETING_BROWSER_ORIGIN=http://127.0.0.1:3168 \
MARKETING_BROWSER_CHANNEL=chrome MARKETING_FULL_JOURNEY=true \
MARKETING_AUTH_STATE_PATH=/private/tmp/marketing-creative-01a-auth.json \
MARKETING_EVIDENCE_ROOT=docs/qa/marketing-saas/creative-01a/existing-journey \
MARKETING_PRODUCT_EVIDENCE_ROOT=docs/qa/marketing-saas/creative-01a/product \
node scripts/marketing-saas-pilot-smoke.mjs
node scripts/marketing-creative-01a-browser.mjs
```

The second browser script adds a separate real local Better Auth session and checks direct cross-tenant access, identity-header forgery and deletion. It deletes only the synthetic source it just uploaded. Browser requests outside the local origin are blocked. Scorecards/coordinator keys are not input to this browser journey, and no human results are written.

Do not run evaluation generators without their read-only/check mode, overwrite Human Review materials, copy coordinator keys into reviewer packages, or publish any audit materials without owner authorization. Stored full reports describe this execution; no combined-union test run or live-model quality assessment is claimed.
