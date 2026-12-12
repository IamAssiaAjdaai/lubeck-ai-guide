# Verified human-acceptance handoff — 22 October 2026

Local branch `codex/mkt-420-product-acceptance`, exact HEAD `4810ce7986bed93dc8b37ce83c299cb66650db2f`. GitHub read confirms PR #420 is still Draft at that SHA. No commit, staging, push, PR edit, external contact or deployment.

## Preservation and reproducibility

All **68 pre-handoff files** match their initial SHA-256 values, including the original scorecards, source/variant key, calibration key, original ZIPs, previous scripts and reports. The old files were not rewritten. A private before-snapshot exists at `/private/tmp/mkt-product-review-01-before.tar.gz` with its fingerprint inventory; do not distribute it. New handoff files are additive. Unrelated CITYWALK working-copy changes remain untouched.

- Original guarded product runner `--check`: 52 artifacts reproduced unchanged.
- Frozen v2 evaluation `--check`: 24 artifacts reproduced unchanged.
- Frozen v1 evaluation `--check`: 20 outputs reproduced unchanged.
- Handoff generator `--check`: exact original-file preservation, mappings and archive contents pass.
- Handoff `--portable-check`: generated synthetic contents and mappings pass without requiring the private preservation inventory. It is not a claim that the local ZIP binary hash is invariant across all compression/runtime versions.

## Complete 248-to-35 mapping

Every original finding ID is accounted for **exactly once**, not merely counted in a set; no ID omitted/duplicated. Every proposed factual claim text remains visible on a source card. Full finding-ID lists and ZIP hashes are in [audit.json](audit.json).

| Case | Original findings | Grouped decisions | Mapping |
| --- | --- | --- | --- |
| s01 | 24 | 3 | exact once |
| s02 | 26 | 4 | exact once |
| s03 | 25 | 3 | exact once |
| s04 | 25 | 3 | exact once |
| s05 | 27 | 5 | exact once |
| s06 | 26 | 4 | exact once |
| s07 | 26 | 4 | exact once |
| s08 | 24 | 3 | exact once |
| s09 | 26 | 4 | exact once |
| s10 | 19 | 2 | exact once |
| Total | 248 | 35 | exact once |

Five admitted synthetic cases require 21 post-generation decisions. The complete SME trial additionally includes 16 initial fact confirmations and 15 theme approvals: **52 design checkpoints across five cases**. None is evidence of actual human action, time, truth validation or approval.

## Archive audit

- Original A/B ZIPs: 24 files each; file bytes match their existing on-disk reviewer materials.
- New A/B handoff ZIPs: 26 files each; same 20 reviewed outputs, independent randomized orders, existing blank forms plus exact three-scale gate sheets and concise German guidance.
- Private coordinator source links point to all ten original and ten new-research outputs at the exact baseline; each original Markdown SHA-256 matches. Participant navigation references all 20 local anonymized outputs, with no broken relative links.
- No coordinator key, calibration gold, direct provider/model/version/source-GitHub identity or private observer form appears inside participant packages. Fictitious business context and `.example` source provenance remain intentionally visible. Structural inference remains possible; this is procedural blinding, not guaranteed anonymity of the variant.
- No credentials, real contact details or actual customer records found. Contents are restricted to known synthetic fixture text and blank forms. Credential/contact sentinels and unexpected external URLs are rejected; this is an audit of this known corpus, not a universal PII detector.
- ZIP metadata/comments/extra fields, duplicate paths and unsafe paths are checked; no unexpected metadata. All entries are Markdown, readback/CRC valid.
- Five single-case SME participant ZIPs: three files each, one complete pack, neutral task sheet and separate safety check. Observer protocol, count/miss recording form and expected calibration outcomes remain outside those ZIPs.

## Executed tests

| Command / check | Observed result |
| --- | --- |
| Full `npm run test:run` | **1,668 passed / 161 skipped**, 242 files passed / 22 skipped |
| `npx vitest run apps/marketing-saas-api/qa-acceptance` | **53 passed** (50 original QA tests + 3 handoff wrappers) |
| `python3 apps/marketing-saas-api/qa-acceptance/handoff_test.py` | **9 passed**, also invoked from one Vitest wrapper, not nine additional unique Vitest tests |
| QA TypeScript including frozen imported contracts | Pass |
| API and frontend typechecks | Pass |
| Green frontend Vite build | Pass; same asset names/sizes as baseline |
| `npm run lint` | 0 errors / 8 existing warnings |
| Protected source/contract/config diff vs exact baseline | Empty |
| `git diff --check` and staged diff | Clean / empty |

Protected paths: production API including auth/tenant/quota accounting and persistence, v1/v2 experimental engines and prior evidence, marketing frontend, shared packages, CITYWALK source, package/lockfile and workflows. Only additive QA/handoff materials differ. Native/Mobile Core and CITYWALK Public/Admin behavior: not changed. Full-suite skips are not integration passes. No database, root Next build or browser journeys were rerun for this document/archive-only handoff; no new remote CI exists because nothing was pushed. Existing PR #420 CI is baseline evidence only.

## Reproduce without writing original inputs

```sh
node --conditions=react-server --import tsx scripts/marketing-saas-product-acceptance.mjs --check
npm run marketing:ai:v2:offline -- --check
npm run marketing:ai:offline -- --check
python3 apps/marketing-saas-api/qa-acceptance/handoff.py --check
python3 apps/marketing-saas-api/qa-acceptance/handoff.py --portable-check
python3 apps/marketing-saas-api/qa-acceptance/handoff_test.py
npx vitest run apps/marketing-saas-api/qa-acceptance
npx tsc --noEmit -p apps/marketing-saas-api/qa-acceptance/tsconfig.json
```

The handoff Python code imports only local-file/archive/hash/JSON/regex utilities; it has no provider, network or account operation. Existing evaluation runners keep their deny-all runtime guard. No credentials are provisioned or read into the handoff. Requests/spend/contact: **0 / €0 / 0**.

## Human gates still blocked

No actual editorial scores, SME elapsed times or missed-critical-claim measurements were entered. They remain null/blank, not assumed zeros. Owner must first authorize private contact/distribution; real independent sessions then complete and lock sheets, calibrate/adjudicate safety, and fill the private decision sheet. Until all proposed gates are genuinely met and the owner separately authorizes a next study: **NO-GO for live-provider work or calls.** No public pilot, billing, release, merge or deployment follows this handoff.
