# MKT-CREATIVE-03 — offline provider preparation and privacy acceptance

2026-10-22 · branch `codex/mkt-creative-01-foundation` · unchanged HEAD `4810ce7986bed93dc8b37ce83c299cb66650db2f`.

**PASS: implemented and verified offline preparation. NO-GO: live provider activation, external paid pilot or production release.** Real-provider behavior is **UNVERIFIED**, intentionally. No commit, push, merge, deployment, API-key provisioning, paid call, remote infrastructure change or real email/customer data was used.

## Implemented

| Phase | Status | Concrete result |
| --- | --- | --- |
| Baseline / reuse | **PASS** | Read Creative-01/01A/02 reports; preserve all 246 pre-existing uncommitted files and private pre-sprint backup. Reuse Creative service, Media Library, atomic private storage, SHA-256 source checks, Brand Kit/version binding, existing charge ledger, review, attachment and export. No separate studio or billing system. |
| Historical privacy | **PASS locally** | Owner-only exact-revision/idempotent erasure removes current Creative content and every Creative historical version; files are immediately unavailable with durable retry cleanup. Rolling 30-day metadata and 90-day settled-cost/event retention is executable. No reviewer actor IDs or business text in new minimal erasure receipts. |
| Provider code | **PASS offline** | Server-only provider port; pinned documented models; pure generation/multipart-edit request descriptors; approved byte-bound references; PNG/WebP fixture ingestion; safe normalization; timeouts/errors; no automatic retry. Authored fixture provider executes the full contract→compositor→review/export pipeline. |
| Factual / brand safeguards | **PASS mechanisms; live effectiveness UNVERIFIED** | Brief uses confirmed facts and current saved post/Kit/source revisions. Selected references require approval and exact hashes before preview/reservation/rendering. Editorial post/asset descriptions are not provider instructions. Exact logo/typography remain deterministic. All outputs are marked mocks and never documentary proof. |
| Quotas / abuse | **PASS offline** | Existing organization image limits plus transaction-serialized global attempts, concurrency and budget limits. Dynamic default-closed kill switch. Unknown charges/invalid results/timeouts retain reservations and active capacity, including after erasure, month rollover and late callbacks. |
| Customer workflow | **PASS** | Select post → style → text/reference mode → approved references → preview exact brief → acknowledge facts → request mock → review image + saved text → approve/attach → manual PNG/manifest export. UI stays in the approved Green B system. Owner erasure is an explicit separate action. |

Local additive migration `0005_creative_privacy.sql` adds a charge metadata-erasure marker plus minimal erasure/retention receipts. It was applied only to two **new synthetic local databases**, `marketing_creative_03_qa` and `marketing_creative_03_browser_qa`, on existing task-owned loopback PostgreSQL 55499. Earlier databases and migrations were not modified. v1 Pack/Brand Context/auth/tenant and experimental v2 contracts remain unchanged. Mobile Core/iOS/Android: not applicable. Existing Public Web landing: regression verified. Authenticated Marketing Web: required and verified. CITYWALK product source is unchanged.

## Provider preparation is not live-provider proof

See [official contract review](PROVIDER-CONTRACT-REVIEW.md) for the fetched primary sources and precise parameter decisions. `gpt-image-2.5-flare-2026-09-08` is the offline default; the corresponding pinned Sunburst model is supported by the serializer. Documentation lists them; account entitlement/availability was not queried.

There is **no live HTTP/SDK transport, credential reader or real-provider enable switch**. `disabledOpenAIProvider` always fails; runtime execution admits mocks only. `openAIContractFixtureProvider` takes authored JSON, not a network callback, and retains mock provenance. Its tests demonstrate the local adapter and existing customer contracts, not OpenAI generation, editing, moderation, availability, cancellation, latency, fidelity or charges. Default customer generation remains procedural geometry. Reference mode verifies sources but does not photographically edit them; the UI says so.

PNG/WebP response handling is tested in the adapter contract. Customer mock export remains PNG, with “MOCK – OHNE KI GENERIERT” burned into actual pixels. A provider-format selector was removed during review because it would suggest a customer export capability this sprint does not offer. The prepared future transport must be separately implemented/reviewed/authorized; it cannot be enabled by inserting an API key into this application.

## Privacy and recovery evidence

`qa-creative-provider/provider.integration.test.ts` directly verifies cross-tenant 404, editor/viewer 403, exact revision, repeated original-command deletion, conflicting replay, database rollback before file deletion, failed unlink, lost unlink acknowledgement, recovery completion without command replay, no resurrection from late worker results, immutable v1 Pack preservation and unchanged usage after erasure. Source/output access is revoked before physical cleanup. Repeated no-op recovery does not create new history.

Time-controlled tests purge expired Kit/media/job/history metadata after 30 days and settled eligible accounting after 90 days while unknown balances survive. Metadata deletion does not release uncertain provider costs or reset organization quotas. Existing 01/02 integrity, expiry, source replacement, approval, tenant, quota, cancellation and orphan tests all still pass. Two explicit reconciliation runs also completed with zero pending files/orphan failures.

[RETENTION-AND-COST-POLICY.md](RETENTION-AND-COST-POLICY.md) defines exact authorization, retention exceptions, minimal records, operational retries and the proposed cost envelope. Creative erasure is **not complete account erasure**: original v1 facts/Packs/auth data deliberately remain. Downloads, clipboard copies, backups and earlier QA evidence cannot be recalled by the server. Human Review/coordinator materials are excluded. Legacy tombstones lacking deletion times require explicit owner erasure. Legal/contractual policy and production backup/object-store erasure remain unresolved; no GDPR certification is claimed.

## Verified customer journey and screenshots

The unchanged full local authenticated journey passed: file-sink email verification → synthetic website intake → human fact confirmation → Pack generation/edit → immutable history → Markdown/clipboard export. The new browser journey passed **57 checks**, including approved reference upload/approval, saved Kit selection, zero-quota brief preview, explicit acknowledgement, mock generation, reviewed hash match, manual PNG/JSON download, stale-text rejection, cached expiry, independent second-tenant direct-access/deletion denial and owner Creative erasure preserving v1 text.

| Width | Brief preview | Actual Creative workspace | Review/export viewport |
| --- | --- | --- | --- |
| 1440 | [Desktop](screenshots/brief-preview-1440.png) | [Full panel](screenshots/creative-workspace-1440.png) | [Result](screenshots/creative-result-1440.png) |
| 768 | [Tablet](screenshots/brief-preview-768.png) | [Full panel](screenshots/creative-workspace-768.png) | [Direct actions](screenshots/review-actions-768.png) |
| 390 | [Mobile](screenshots/brief-preview-390.png) | [Full panel](screenshots/creative-workspace-390.png) | [Direct actions](screenshots/review-actions-390.png) |
| 375 | [Small mobile](screenshots/brief-preview-375.png) | [Full panel](screenshots/creative-workspace-375.png) | [Direct actions](screenshots/review-actions-375.png) |

Actual desktop/tablet/mobile preview and action screenshots were visually inspected. Green/charcoal/Sage/Lime/Lilac and Manrope form readability remain consistent. A long selected source name wraps in its checkbox; native selects may truncate long option labels. Mobile brief confirmation requires normal scrolling; there is no hidden or overflowing control. Full-element captures can include the fixed bottom navigation at its capture position; viewport action captures show actual reachable controls. [Erasure completion](screenshots/erasure-complete-375.png) and [cached expiry](screenshots/expired-before-cleanup-375.png) show real local states. Landing and Brand Kit/media evidence also exists at all four widths.

Zero external-origin browser attempts, zero JavaScript errors, zero horizontal overflow, zero automated axe A/AA violations at all four widths. Automated axe does not prove complete accessibility, and automated acknowledgements are not independent human editorial/SME acceptance. No human scores or review timings were created.

## Exact test results

| Check | Result | Evidence |
| --- | --- | --- |
| Full repository units | **1,645 passed / 217 skipped / 0 failed**, 1,862 cases, 267 files | `test-evidence/unit-results.json` |
| Complete Creative acceptance/security/contracts | **86/86 passed**: original 28 + 01A 4 + 02 hardening 16 + new integration 20 + new portable contract 18 | `test-evidence/creative-integration.json` |
| Existing PostgreSQL auth / Pack / offline service | **28/28 passed**: 2 + 7 + 19 | `test-evidence/legacy-integration.json` |
| Existing complete browser journey | **PASS** | `test-evidence/journey.log` |
| New Creative journey + responsive + axe | **57 checks PASS**, four widths, zero automated violations/errors/external attempts | `browser-results.json` |
| Actual downloaded mock PNGs | **3/3 offline OCR PASS** | `png-ocr-results.json` |
| Browser build boundary | **PASS**, no provider URL/model/key markers in JS/HTML | `browser-bundle-boundary.json` |
| Lint | **PASS**, 0 errors / 10 warnings | `test-evidence/lint.log` |
| API / UI / new QA / repository typechecks | **PASS** | Separate `*-types.log` files |
| Vite SaaS + root Next webpack builds | **PASS**; synthetic build-only environment | `test-evidence/ui-build.log`, `root-build.log` |
| Local migrate + checksums / ledger verifier | **PASS**, six SaaS migrations, integration and browser databases | `db-migrate.log`, `db-verify.log`, `browser-db-verify.log` |
| Root schema drift check | **PASS**, no schema change generated | `db-generate.log` |
| Explicit recovery twice | **PASS**, no pending cleanup/errors | `recovery-first.log`, `recovery-repeat.log` |
| Diff / preservation | **PASS** | `preservation-evidence.json`, `test-suite-reconciliation.json`, `diff-check.log` |

Skipped general-suite tests remain explicit DB/infrastructure gates; they are not counted as passed. Dedicated runs execute the affected Creative and legacy database cases. Other unrelated CITYWALK integration infrastructure was not accessed. Root CITYWALK `db:migrate`/`db:verify` were not run; affected SaaS migrations and verification ran only on synthetic local DBs. Reproduction: [REPRODUCE.md](REPRODUCE.md).

All **1,824 Creative-02 cases** remain with identical status; the 38 additions are 18 portable contract passes and 20 database-gated integration cases. All **1,776 cases / 262 source files shared with Human Review** remain identical. Historical Human Review's 53 additional cases stay isolated and unchanged. **117/117 protected Human Review files match**, none missing; all 246 initial Creative files are retained; no prior QA report, screenshot or evidence file changed. Only scoped implementation/test files were updated, with a private pre-sprint backup. No independent results or coordinator keys were copied into new artifacts.

## Remaining gates and decision

**GO:** preserve this uncommitted offline implementation and review the adapter/privacy code and actual UI evidence. **NO-GO:** real image calls, external paid pilot, public signup/billing, remote storage, release or deployment.

A separately authorized bounded live experiment still needs owner/human acceptance; approved data/rights/retention and operational handling; actual account/model eligibility; a reviewed live transport; worst-case pricing/currency bounds; authenticated receipt/reconciliation logic and stop conditions. The proposed maximum three sequential synthetic requests / €3 risk envelope is **not spending authorization or a validated vendor estimate**. Current Images request parameters do not guarantee a monetary cap; stay blocked unless an independently defensible bound is established.

Local mock tests cannot establish model factual/visual safety. Approved facts can themselves be unsafe, source rights are declarations, and prompt instructions are not a semantic guarantee. Original German text-engine/human acceptance questions remain open. Production object storage, automated scheduling, multi-worker operations, real vendor failures/charges and backup/account erasure remain unverified. Normalized ingestion deliberately rejects compressed images above 3 MiB or dimensions above 4096px; future real output compatibility needs bounded validation before changing those limits.

Exact sprint delta: [CHANGED-FILES.txt](CHANGED-FILES.txt); source hashes: [SOURCE-SHA256.json](SOURCE-SHA256.json); review patch relative to the preserved uncommitted Creative-02 baseline: [SPRINT-DELTA.patch](SPRINT-DELTA.patch). Nothing was committed, pushed, merged or deployed.
