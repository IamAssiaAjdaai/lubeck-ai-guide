# Execution evidence — 22 October 2026

Base: exact `4810ce7986bed93dc8b37ce83c299cb66650db2f`; isolated branch `codex/mkt-420-product-acceptance`. All new files remain local/uncommitted. No push, remote CI run or PR update for this work. PR #420 remains Draft at the reviewed commit.

| Check | Observed result |
| --- | --- |
| Full `npm run test:run` | 1,665 passed / 161 skipped; 241 files passed / 22 skipped (baseline 1,615 + 50 new) |
| `npx vitest run apps/marketing-saas-api/qa-acceptance` | 50 passed |
| `npx tsc --noEmit -p apps/marketing-saas-api/qa-acceptance/tsconfig.json` | Pass, including imported frozen v2/core types |
| Guarded product runner + `--check` | Pass, 52 deterministic artifacts; seed retained for reproducible randomization |
| Frozen v2 `npm run marketing:ai:v2:offline -- --check` | Pass, 24 artifacts unchanged |
| Frozen v1 `npm run marketing:ai:offline -- --check` | Pass, 20 outputs unchanged |
| `npm run marketing:ai:offline -- --guard-probe` | Pass, six denied transport/process probes |
| Fake-key/AI-enabled and unsupported `--live` runner regressions | Pass; no ambient flag activates a provider |
| `npm run lint` | 0 errors / 8 existing warnings |
| API and green frontend typechecks | Pass |
| Green frontend Vite build | Pass; same output asset names/sizes as frozen base |
| Reviewer archive packaging | Two ZIPs, 24 files each; CRC/readback valid; no coordinator/key included |
| Snapshot/version/tenant/specialist review tests | Pass; no unreviewed or undersized paid-pack export |
| Existing source/contract/evidence diff and `git diff --check` | Clean; only new QA directory, guarded script and new local reports/bundles |

Full suite skips are not integration passes. PostgreSQL tests, root Next build/typecheck and browser journeys were not rerun for this QA-only design review; no production routes, schema, persistence or frontend changes. Existing #420 CI is baseline evidence, not CI for these uncommitted additions. No production or existing QA database was changed.

## Reproduce

```sh
node --conditions=react-server --import tsx scripts/marketing-saas-product-acceptance.mjs
node --conditions=react-server --import tsx scripts/marketing-saas-product-acceptance.mjs --check
python3 apps/marketing-saas-api/qa-acceptance/package.py
npx vitest run apps/marketing-saas-api/qa-acceptance
npx tsc --noEmit -p apps/marketing-saas-api/qa-acceptance/tsconfig.json
npm run test:run
npm run lint
```

The existing guard is installed after trusted compiler warmup and before evaluating QA code. It blocks accidental runtime network/new process/worker use in trusted evaluation code; it is not an OS sandbox. The separate Python packaging step only reads the generated local reviewer folders and builds ZIPs with standard-library code. It performs no evaluation, provider or network operation. There are no new dependencies or credential setup steps.

Admission tests use quota/provider spies, not real billing/quota mutations. Missing/stale/unapproved/duplicate/insufficient/known-unsafe/conflicting input and missing specialist coverage never invoke either callback. Real future integration needs server-side authorization and atomic recheck/reservation; it is not silently added to v1 or v2 here.

All review responses and timing fields are blank. The simulated coverage metadata and approval decisions are test fixtures, not actual SMEs or human endorsements. No reviewer was contacted. Current requests/spend: **0 / €0**. No merge, deployment, public access/collection, real email or billing.
