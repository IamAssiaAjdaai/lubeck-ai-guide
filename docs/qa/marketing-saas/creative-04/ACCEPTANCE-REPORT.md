# MKT-CREATIVE-04 — Default-off image HTTP boundary

2026-10-22 · `codex/mkt-creative-01-foundation` · unchanged HEAD `4810ce7986bed93dc8b37ce83c299cb66650db2f`.

**PASS for the implemented and offline-verified transport boundary. BLOCKED / NO-GO for live generation, external paid pilot or release.** The real HTTP code is implemented, but no live provider operation, account access, image quality, latency or billing behavior has been demonstrated. No real provider call, spending, credential activation/provisioning, real email/customer data, production change, commit, push, merge or deployment occurred. No CITYWALK source or independent Human Review material changed.

Mobile Core/iOS/Android: not applicable; Public Web: existing Green B landing regression; authenticated Marketing Web: required and verified. This report supersedes only the earlier “no HTTP transport implemented” limitation, leaving previous evidence intact.

## Implemented boundary

- Server-only fixed-origin `fetch` transport for pinned Flare text-to-image. Independent explicit transport/spend/price-bound approvals default false; global kill switch defaults on. Spend authorization expires within one hour of server startup and is checked at dispatch. The normal local runner additionally forces all live gates off and keeps its non-loopback network guard.
- Secrets are resolved lazily only after gates/contract checks, on the server. No configurable provider URL, redirect, SDK retry or raw provider-error logging. Browser bundle checks found no endpoint, model identifier, server secret variable or synthetic test credential. No real credential was inspected or read by this QA run.
- Reuses the existing tenant-authorized Pack, confirmed fact snapshot, Brand Kit revision and captured hash-validated logo bytes. Real admission requires the exact human-reviewed text-only brief hash before reserving quota. Editorial post text is excluded from provider instructions. Real editing/reference requests are rejected before dispatch; existing mock editing is preserved. Prompt guidance cannot guarantee semantic/visual factual correctness.
- Bounds prompt and response bytes; validates one base64 result, JSON HTTP MIME, actual PNG signature/decoder format, exact dimensions, decoded pixel limits and image size **before** normalization/private storage. URLs and mismatched metadata/pixels fail closed. Raw provider image hash, approved source hashes and final composited output hash remain separate. Model provenance is persisted for the real branch only.
- Existing deterministic Green B typography/logo composition remains. Mock images keep the burned German “MOCK – OHNE KI GENERIERT” label and existing export allowlist. The separately tested real branch uses “KI – SYNTHETISCHE ILLUSTRATION”, not a mock assertion. All API “real response” fixtures are authored JSON/Sharp pixels, not actual AI output.
- Existing atomic PostgreSQL reservations, tenant/global admission, immutable history, source approval checks and manual exact-output review/attachment/export remain in place. Real mode further forces a global 1-attempt / 1-active / €0.10 reservation policy. Both successful and failed dispatched real responses keep billing/concurrency unresolved; local cancellation, expiry, stale facts, storage failure or interruption never imply zero cost. There is no automatic settlement or retry. A reservation is **not** an enforceable vendor maximum.

## Direct verification

| Gate | Result | Exact evidence under this directory |
| --- | --- | --- |
| Full unit inventory | **PASS: 1,690 passed, 230 skipped, 0 failed; 1,920 cases / 271 files** | `test-evidence/unit-results.json`, `unit.log` |
| Creative/regression/transport integration | **PASS: 144/144** | `test-evidence/creative-integration.json` |
| New transport/experiment cases | **PASS: 58 new cases — 45 portable, 13 PostgreSQL** | `apps/marketing-saas-api/qa-creative-transport/` sources; integration report |
| Historical Creative cases | **PASS: 86/86** | Same integration report: original 28 + 01A 4 + 02 16 + 03 38 |
| Legacy auth/Pack/offline-service DB contracts | **PASS: 28/28** | `test-evidence/legacy-integration.json` |
| Authenticated onboarding → confirmed facts → Pack/editor/history/export | **PASS**, synthetic website and local verification file sink | `test-evidence/pilot-browser.log`, `journey/` |
| Brand Kit → media approval → brief → mock generation → review → attach/export | **PASS: 57 browser checks**, including tenant access, stale/expired states and owner erasure | `browser-results.json`, `test-evidence/creative-browser.log` |
| Responsive/accessibility | **PASS automated**, 1440/768/390/375, no checked overflow, axe violations, JS errors or external requests | `browser-results.json`, `screenshots/` |
| Actual standalone mock PNG label | **PASS OCR**, downloaded PNGs | `png-ocr-results.json`, `exports/` |
| UI/server/QA/root typechecks | **PASS** | Separate `*-types.log` files in `test-evidence/` |
| Lint | **PASS: 0 errors, 10 existing warnings** | `test-evidence/lint.log` |
| SaaS Vite + root Next webpack builds | **PASS**, synthetic build-only environment | `test-evidence/ui-build.log`, `root-build.log` |
| Local SaaS migration/verification + schema drift | **PASS**, unchanged six migrations; no schema drift | `db-migrate.log`, `db-verify.log`, `browser-db-verify.log`, `db-generate.log` |
| Recovery / repeated cleanup | **PASS local**, interrupted post-dispatch storage fault keeps hold; no retry | New DB recovery regression; `recovery-first.log`, `recovery-repeat.log` |
| Browser secret/provider boundary | **PASS** | `browser-bundle-boundary.json` |
| Preservation / shared-suite reconciliation / diff | **PASS** | `preservation-evidence.json`, `test-suite-reconciliation.json`, `test-evidence/diff-check.log` |
| Executable live-test preflight | **BLOCKED as required**, exit 2, zero requests | `live-experiment-preflight.json` |

The 230 general-suite skips are explicit infrastructure/DB gates, not passes. Dedicated runs execute the affected Creative and legacy database tests. Unrelated CITYWALK integration infrastructure was not accessed; root CITYWALK migrations/verification were not run. A transient added mock-manifest key failed its allowlist regression during iteration; the key is now real-branch-only, and all final runs pass.

All **1,862 Creative-03 cases** remain with identical status. The 58 additions explain the current count; no prior test was removed or relaxed. All **1,776 cases / 262 source files shared with Human Review** remain unchanged. **117/117 protected Human Review files match**, all **348** pre-sprint uncommitted files are retained, no earlier QA report/screenshot/evidence changed, and a private full pre-sprint backup remains outside the repo. No human scores, timings or coordinator materials were copied into new artifacts.

## Screenshot inspection

Actual final mock application screenshots are in `screenshots/`: `creative-result-1440.png`, `review-actions-768.png`, `review-actions-390.png`, `review-actions-375.png`, plus complete workspace, Brand Kit/media, brief and green landing at every required width. Direct visual inspection found readable German review text, usable paired approval/export controls and consistent Green B styling. Mobile keeps the existing jump-to-review control. No redesign or broad UI adjustment was needed. Owner visual approval remains a separate human action; automated axe is not full assistive-technology certification. No screenshot is presented as evidence of a live model.

## Remaining blockers and precise next decision

See [official contract review](PROVIDER-CONTRACT-REVIEW.md) and the [executable one-request experiment proposal](LIVE-EXPERIMENT-PROPOSAL.md). Selected model is publicly documented, but account access remains unverified. Proposed future ceiling: **one request / €0.10 inclusive / one hour / no retries**. Current authorized ceiling: **€0 / zero requests**.

**BLOCKED:** no independently defensible, enforceable worst-case vendor spend bound was found; the Images endpoint has no monetary/output-token cap. Local reservations, bytes and timeouts cannot supply that guarantee. Separate explicit owner approval, actual model eligibility, reviewed data/retention conditions, exact synthetic project/version/brief and a fresh private auth session are also missing. The checked-in proposal and executable runner refuse execution today. Never assert the price-bound flag based only on an estimate or a dashboard alert.

Real editing, alternative models/formats, receipt-based automatic reconciliation, production storage/operations and provider cancellation are not enabled or claimed. Unknown charges remain held, including after erasure; legal/operational retention questions from Creative-03 remain open. Approved facts/declared asset rights and prompts cannot prove all output claims safe. Human review remains necessary. This sprint does not resolve the independent German editorial acceptance or authorize any public pilot.

**GO:** preserve/review this uncommitted offline implementation. **NO-GO:** real generation, spend, release and external paid pilot. The incremental source delta is 19 files (9 existing files updated, 10 added); all other new files are QA evidence/documentation. Exact scope: [CHANGED-FILES.txt](CHANGED-FILES.txt); source hashes: [SOURCE-SHA256.json](SOURCE-SHA256.json); incremental review patch: [SPRINT-DELTA.patch](SPRINT-DELTA.patch). Reproduction: [REPRODUCE.md](REPRODUCE.md).
