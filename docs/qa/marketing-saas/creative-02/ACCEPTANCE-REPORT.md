# MKT-CREATIVE-02 — offline hardening acceptance

2026-10-22 · `codex/mkt-creative-01-foundation` · unchanged HEAD `4810ce7986bed93dc8b37ce83c299cb66650db2f`.

**PASS for the targeted local mock repairs and preservation as an uncommitted reviewable implementation. BLOCKED / NO-GO for a real-provider experiment, external paid pilot or release.** No commit, push, merge, deployment, real provider call, paid generation, credential activation, real email/customer data or production infrastructure change was performed. All new data is synthetic. No CITYWALK product source or independent human scorecard/key was modified.

This report supersedes the F1–F3 defect states in the historical 01A report; that report and all earlier evidence remain byte-identical. Mobile Core: not applicable; Public Web: existing green landing regression check; authenticated Marketing Web: required and verified. No iOS/Android acceptance is claimed.

## Findings and repairs

| Item | Result | Direct evidence |
| --- | --- | --- |
| F1 source integrity | **PASS** | Source reads compare the exact returned buffer with the stored approved SHA-256. Rendering receives that captured verified logo buffer, not a later path read. All source references are verified at admission/completion and before output use. Missing/corrupt/tampered sources return safe `ASSET_INTEGRITY_FAILED`; output corruption has its own safe error. Source hashes stay separate from generated-output hashes. |
| F2 expired state | **PASS** | Service reads compute `expired`/availability at the deadline, report expired state and remove current attachment/review availability before cleanup. Review/preview/attach/export deny access at exactly expiry; one millisecond earlier remains usable. Cached UI independently disables use, removes the attached label and changes the history label to “Abgelaufen”. |
| F3 explicit standalone mock label | **PASS** | Every newly composed mock PNG contains **“MOCK – OHNE KI GENERIERT”** plus the retained synthetic-illustration disclosure. Local pixel OCR passed all six ratio/font samples and three actual downloaded PNGs. Uploaded source photos/logos are unchanged. Legacy image jobs without disclosure version 2 require regeneration; approved historical pixels are not rewritten. |
| F4 mobile discovery | **PASS technically; owner visual approval pending** | One narrow link above the tall preview jumps directly to image/text review and export at <=800px. Tested at 768/390/375px; actual controls are visible after activation. No layout, palette or general navigation redesign. |
| File/job recovery | **PASS for local QA** | Durable failed-delete queue, ENOENT/lost-acknowledgement retries, immutable atomic no-replace file publication, 24h orphan grace and reference-aware global locking. Interrupted processing after 15 minutes becomes failed while unknown reservation/capacity remain held; both late success and late failure cannot silently release that hold. Repeated no-op recovery avoids new history snapshots. |
| Retention / metadata erasure | **DOCUMENTED; production implementation BLOCKED** | [RETENTION-PRIVACY.md](RETENTION-PRIVACY.md) specifies each record class, immediate revocation, explicit physical retries, retirement rules and remaining historical-metadata erasure work. No claim of complete automated erasure or compliance approval. |
| Export privacy | **PASS for new local manifests** | Manifest v2 omits reviewer actor IDs, tenant/project/generation/asset IDs, complete facts, full brief and Brand Kit. It preserves selected post content and minimal version/hash evidence. Nonplayable mock video bytes are minimized too. Existing v1 Pack/API and v2 research contracts remain unchanged. |

Regression detail: `apps/marketing-saas-api/qa-creative-hardening/hardening.integration.test.ts` contains **16 new cases**, separately identifiable from the original 28. They cover missing sources, atomic replacement, in-place mutation, unauthorized access/mutation, asynchronous source replacement during composition, exact captured-buffer output equivalence, unchanged source pixels, separate hashes, manifest allowlist, legacy regeneration, exact expiry, failed deletion before/after unlink, expired-file retry, interrupted late success/failure, minimal nonplayable video, writer/reconciler lock coordination, orphan grace and permission-fault retry, and immutable final-key publication. These are deterministic fault injections, not a production incident/power-loss certification.

The four 01A probes remain separate. Two defect characterizations now assert the corrected F1/F2 behavior; new observations go to `updated-acceptance-observations.json`, never to 01A's historical evidence.

## Customer journey and security acceptance

| Stage | Result | Evidence |
| --- | --- | --- |
| Local auth → website intake → confirm facts | **PASS** | Existing full demo browser journey, local file-sink verification only. |
| Generate/edit Marketing Pack → history → Markdown/clipboard export | **PASS** | Same complete journey; original Pack contracts and quotas unchanged. |
| Brand Kit → media upload/metadata/rights/source approval | **PASS** | Actual UI flow, all four widths; MIME spoof/oversize rejection. |
| Mock image → exact review → post attachment → manual PNG/JSON export | **PASS** | New browser harness; downloaded PNG hash equals reviewed manifest hash. |
| Cached expiry before server cleanup | **PASS** | Browser clock advances 25h without a server sweep; image unavailable, attached label removed, export disabled, history reads “Abgelaufen”. |
| Cross-tenant / unauthenticated / deleted direct access | **PASS** | Two independent verified Better Auth tenants; forged identity headers do not grant access; other-tenant reads/deletes return 404; unverified session 401; deleted source 404. |
| Stale facts/assets/kit/text approval | **PASS** | Original Creative security cases plus saved-text UI invalidation and source-byte regressions. |
| Image/video quota, duplicate/concurrent requests, cancellation, failure, timeout/unknown cost | **PASS offline** | Original 28 Creative tests, retained 01A organization-concurrency probes and new interruption tests. No vendor charge evidence is inferred. |
| Video UI / real provider access | **PASS closed boundary** | No customer video-generation control; only internal mock jobs, JSON manifests and nonplayable declarations. Provider interfaces remain contracts only. |

`browser-results.json`: **49 checks**, no external-origin browser requests, no JavaScript errors, no horizontal overflow, and **zero automated axe WCAG A/AA violations** at 1440/768/390/375px. Automated checks do not establish full accessibility or real SME usability acceptance. No human scores/timings were invented.

## Actual screenshots and owner recommendation

| Width | Result viewport | Full Creative panel | Review actions |
| --- | --- | --- | --- |
| 1440 | [Desktop](screenshots/creative-result-1440.png) | [Panel](screenshots/creative-workspace-1440.png) | Inline desktop column |
| 768 | [Tablet](screenshots/creative-result-768.png) | [Panel](screenshots/creative-workspace-768.png) | [After direct jump](screenshots/review-actions-768.png) |
| 390 | [Mobile](screenshots/creative-result-390.png) | [Panel](screenshots/creative-workspace-390.png) | [After direct jump](screenshots/review-actions-390.png) |
| 375 | [Small mobile](screenshots/creative-result-375.png) | [Panel](screenshots/creative-workspace-375.png) | [After direct jump](screenshots/review-actions-375.png) |

Compare the unchanged [01A mobile before](../creative-01a/screenshots/creative-result-375.png) with the new 375px action view. Recommend accepting the direct-jump link: the tall image remains intact and the person can reach review/export without traversing it. Green/charcoal/Lime/Lilac identity is preserved. Desktop and the tablet/mobile action screenshots were visually inspected. Full-panel captures may include the fixed bottom navigation at its capture position; use viewport action screenshots to assess actual visible controls. [Expired UI](screenshots/expired-before-cleanup-375.png), [Brand Kit/media](screenshots/brand-kit-media-390.png), and [standalone 16:9 PNG](standalone-png/16x9-Manrope.png) are additional real evidence. Landing screenshots exist at all four widths; landing source is unchanged.

## Exact verification results

| Check | Result / evidence |
| --- | --- |
| Full repository unit inventory | **1,627 passed, 197 skipped, 0 failed**, 1,824 cases / 265 files. `test-evidence/unit-results.json` |
| Creative PostgreSQL/security regression suite | **48/48 passed**: original 28 + updated 01A 4 + new hardening 16. `test-evidence/creative-integration.json` |
| Affected legacy PostgreSQL integration | **28/28 passed**: auth 2, Pack 7, offline service 19. `test-evidence/legacy-integration.json` |
| Existing full authenticated browser journey | **PASS** (`MARKETING_SAAS_COMPLETE_DEMO_JOURNEY_PASS`) |
| New Creative browser journey / axe | **49 checks PASS**, four widths, zero automated violations/errors/external attempts. `browser-results.json` |
| Standalone PNG pixels | **9/9 OCR PASS**, including six ratio/font samples and three browser downloads. `standalone-png/ocr-results.json` |
| Lint | **PASS: 0 errors, 10 warnings**; warning list retained in `test-evidence/lint.log` |
| Typechecks | **PASS**: API, SaaS UI, updated acceptance, new hardening and repository scopes. Separate logs in `test-evidence/`. |
| Builds | **PASS**: SaaS Vite build and root Next webpack build with synthetic build-only environment. Logs retained. |
| Schema / isolated DB | **PASS**: no schema drift; existing five SaaS migrations and version/ledger verifier pass. No migration file changed. No production or CITYWALK DB operation. |
| Explicit recovery twice | **PASS**: both runs 0 interrupted / 0 pending deletions / 0 orphan failures. Fault-injected retry paths pass separately. |
| Whitespace | **PASS** `git diff --check` |
| Preservation | **PASS**: 152 prior files retained; only nine scoped source/test files updated; no earlier QA evidence changed; **117/117 protected Human Review files unchanged**. `preservation-evidence.json` |

Full-suite skips are explicit DB/infrastructure gates, not silently counted as passes. Dedicated suites execute the affected database cases. Commands and scope restrictions are in [REPRODUCE.md](REPRODUCE.md).

## Test reconciliation

`test-suite-reconciliation.json` retains every **1,804** original Creative inventory case with identical status. **1,776 shared Human Review cases / 262 files remain identical** in status and source bytes. Historical 1,625 Creative passes become 1,627 because two new portable storage tests run in the general suite. The 197 skips are 161 shared baseline + 18 original Creative DB + 4 01A DB + 14 new hardening DB. The 20 cases added since the original inventory are the four 01A probes and sixteen hardening cases.

The historical Human Review total remains 1,668 passes (1,615 shared + 53 Human-only). Those 53 independent acceptance/handoff tests remain isolated; they were not copied, altered or presented as current Creative coverage. No human results are modified or inferred.

## Readiness and remaining blockers

**GO:** retain and review this local offline implementation. F1–F3 are repaired with regression evidence; F4 has a minimal owner-review recommendation; recovery/privacy scope is explicit and testable.

**BLOCKED:** real-image experiment authorization. Required next decisions are owner acceptance of this hardening and mobile evidence; independent editorial/SME acceptance; approved erasure/operator tooling and data handling; provider-specific safety/network/receipt/worst-case price controls and a bounded separately authorized experiment. Existing proposed numerical budgets are hypotheses, not verified vendor prices or spending authorization. Production object storage, scheduler/monitoring, real vendor cancellation/charges and operational power-loss recovery are unverified. Local filesystem integrity checks do not defend against a fully compromised host or database. Prior downloads cannot be recalled. No public/paid pilot, provider activation, real generation or automatic publishing is ready or enabled.

Exact sprint delta: [CHANGED-FILES.txt](CHANGED-FILES.txt). Existing Creative implementation and historical evidence remain in place. No commit or push is authorized; all work remains local and uncommitted for owner review.
