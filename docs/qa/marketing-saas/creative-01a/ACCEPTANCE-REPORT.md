# MKT-CREATIVE-01A — Focused acceptance audit

22 October 2026 · local technical audit · `codex/mkt-creative-01-foundation` · HEAD `4810ce7986bed93dc8b37ce83c299cb66650db2f`.

**Decision: safe to preserve as an uncommitted, default-off, reviewable local implementation, with the findings below. External paid pilot and live providers remain NO-GO.** This assistant-led technical audit adds independent probes; it does not substitute for independent human editorial/SME review or owner visual approval.

No application code was changed: no blocking defect was demonstrated inside the tested local/API threat boundary. Only additive audit tests, scripts and evidence were created. All 86 pre-existing uncommitted Creative files and all 117 historically protected Human Review files remain byte-identical. No human scores, timings or review results were changed.

## Customer journey — directly executed with synthetic data

| Stage/control | Status | Evidence |
| --- | --- | --- |
| Authenticated onboarding / website intake | PASS | Fresh local Better Auth account, file-sink verification, synthetic `glanz.example` import; `test-evidence/existing-journey.txt` |
| Fact confirmation | PASS | Explicit selection/confirmation persisted before Pack creation; `product/facts.webp` |
| Marketing Pack, editing, history, text export | PASS | Existing full journey, version round-trip and Markdown/clipboard export; `existing-journey/` |
| Brand Kit | PASS | Persisted colors/font/logo selection and kit revision; `screenshots/brand-kit-media-*.png` |
| Media upload / source review | PASS | Normalized PNG, metadata and source/rights acknowledgment; owner access verified; invalid MIME/size rejected |
| Mock creative / paired review | PASS | Private rendered illustration, exact saved text shown and review binding checked |
| Attach / manual export | PASS | PNG + JSON downloaded; output bytes match reviewed hash; original text quota unchanged |
| Stale/deleted asset and cross-tenant protection | PASS | Fresh HTTP attempts from two independently verified sessions; guessed/borrowed asset IDs and cross-tenant mutation denied; owner gets 404 after deletion |
| Image/video quotas and async mock costs | PASS | 32 focused tests: duplicates, six concurrent identical admissions, cross-project organization caps, independent per-kind limits, known failures, cancellation, unknown holds, month rollover, expiry/errors |
| Video remains mock-only | PASS | Internal JSON manifest has `playableVideo:false`; no customer video control, video MIME output or live Seedance adapter; source and executed lifecycle tests agree |
| Standalone PNG explicitly says “mock, not AI-generated” | **FAIL — P2** | Burned-in label says DEMO/SYNTHETISCHE ILLUSTRATION, but not MOCK/OHNE KI. App and JSON explicitly identify mock output. Interpretation after separating PNG from context cannot be guaranteed. |
| Actual owner/SME usability, editorial quality, live provider suitability | **BLOCKED** | No real human review sessions/timings or real model output; previous Human Review gates remain pending |

“PASS” above means automated functional execution, not real human approval or verification that self-declared business facts are true. Mock illustrations depict geometry, not staff, premises, products or customer results. They are not evidence of actual business work.

## Confirmed findings and visual review

Severity: P1 would block retaining the current local implementation; P2 requires correction before stronger acceptance/real-customer use; P3 is an owner usability decision. No P0/P1 issue was demonstrated; that is not proof of absence.

| ID / severity | Direct evidence | Assessment |
| --- | --- | --- |
| F1 **P2 — source bytes not revalidated** | `independent-observations.json`: approved source hash differs from bytes served after a controlled replacement in a new temporary fixture. Replacement pixels appear in an approved mock export while its brief still cites the old source hash. `service.ts:381` and `:499` read source bytes without comparing the approved hash. | A privileged local filesystem edit is required in this reproduction; **no cross-tenant or HTTP overwrite exploit was demonstrated**. Output hash validation itself passes, but source provenance can be wrong. Must fail closed before preview/use of changed source bytes in the next hardening scope. |
| F2 **P2 — expired attachment status** | Time-controlled probe returns `{state:'completed', expired:true, attached:true}` before sweep; export correctly rejects with `CREATIVE_UNAVAILABLE`. `service.ts:226` omits expiry from computed attachment status; UI can say “Entwurf bereit · Ausgabe abgelaufen”. | Confusing state, not an observed expiry bypass. Sweep clears attachment. Compute availability consistently without requiring cleanup first. |
| F3 **P2 — standalone mock disclosure** | Actual PNG and `provider.ts:139`; JSON has `provider:'mock'`, but burned-in label only identifies demo/synthetic. | Cannot confirm the strict “cannot be mistaken for real AI output” requirement for a separated PNG. Add explicit MOCK/OHNE KI text later; retain documentary disclaimer and metadata. No evidence of actual model generation was fabricated in this audit. |
| F4 **P3 — tablet/mobile review discovery** | Actual 768/390/375 screenshots put the tall preview ahead of review/export; bottom navigation may sit over the viewport's current action area. | Export was reached and clicked successfully after scrolling at narrow widths; no permanently unreachable action or horizontal overflow was observed. Owner should assess preview height and action discovery. No redesign made. |

Original and fresh result screenshots at **all four widths were visually inspected**. Green/charcoal/Lime/Lilac identity and readable product typography remain consistent. Long logo names truncate in the native select; the actual saved value remains available. Element screenshots can include the fixed mobile nav at its capture position; use the viewport result images to assess the real visible screen.

| Width | Actual result viewport | Complete Creative panel | Brand Kit / media |
| --- | --- | --- | --- |
| 1440 | [Desktop](screenshots/creative-result-1440.png) | [Panel](screenshots/creative-workspace-1440.png) | [Kit](screenshots/brand-kit-media-1440.png) |
| 768 | [Tablet](screenshots/creative-result-768.png) | [Panel](screenshots/creative-workspace-768.png) | [Kit](screenshots/brand-kit-media-768.png) |
| 390 | [Mobile](screenshots/creative-result-390.png) | [Panel](screenshots/creative-workspace-390.png) | [Kit](screenshots/brand-kit-media-390.png) |
| 375 | [Small mobile](screenshots/creative-result-375.png) | [Panel](screenshots/creative-workspace-375.png) | [Kit](screenshots/brand-kit-media-375.png) |

These are actual local renders and authored procedural images, not genuine AI samples. The fresh browser run passed **41 checks**, zero JavaScript errors, zero external-origin attempts, zero overflow at the four widths and zero automated axe violations. Automated axe does not replace manual accessibility acceptance. No human usability time was measured.

## Test-suite reconciliation — no shared-test divergence observed

Both inventories were freshly executed **before adding the four new audit probes**. Exact test names, duplicate-name ordinals, statuses, file hashes, config hashes and collection roots are in `test-suite-reconciliation.json`.

| Inventory | Passed | Skipped | Total cases | Files |
| --- | ---: | ---: | ---: | ---: |
| Shared baseline | 1,615 | 161 | 1,776 | 262 |
| Creative additions | 10 | 18 | 28 | 1 |
| Creative worktree full run | **1,625** | **179** | **1,804** | **263** |
| Human Acceptance additions | 53 | 0 | 53 | 2 |
| Human Review worktree full run | **1,668** | **161** | **1,829** | **264** |

**1,668 − 1,625 = 53 − 10 = 43.** All 1,776 shared cases have matching results; all 262 shared test files are byte-identical. Both worktrees use identical Vitest/TS configuration and the same installed dependency directory. Python's nine handoff cases run inside one of the three handoff wrappers; they are not nine extra Vitest cases.

Coverage differs deliberately: Creative lacks the uncommitted 53 sufficiency/semantic-review/blinded-packet/handoff tests; Human Review lacks the Creative media/cost/lifecycle tests. That does not establish a shared-code regression. It **does** mean neither branch alone represents the union of acceptance coverage. The missing Human QA gate is not silently implemented in v1 production. Existing German copy/three-distinct-post acceptance questions therefore remain open.

The 18 skipped Creative DB cases were executed in the focused 28/28 run. Four new DB-gated audit probes were then added and passed; the final combined run is **32/32**. These four probes are not included in the historical 1,625/1,668 inventories. Two are characterization probes that expose F1/F2: their green test execution is **not a product acceptance pass for those behaviors**. Future fixes must update these probes to assert fail-closed/correct status behavior.

## Evidence and remaining privacy/security boundaries

Fresh evidence: `test-evidence/creative-full.json`, `human-full.json`, `creative-integration.json`, `independent-integration.json`, `combined-32.json`; `browser-results.json` (41 assertions and four axe results); `independent-observations.json`; reviewed sample PNG/JSON under `exports/`. Audit additions pass lint and TypeScript. Isolated SaaS ledger verification passes with five existing migrations. No migration was added/applied. Product builds were not repeated: application sources are unchanged; earlier build logs remain historical MKT-CREATIVE-01 evidence, not a new build claim.

Directly verified: verified-session isolation, cross-tenant direct file/job denial despite forged identity headers, asset ownership by project, viewer-write denial, stale facts/text/kit/asset approval rejection, delete revocation, idempotency and bounded simulated costs. Actual provider spend is zero. No provider credentials were provisioned or activated. Real model reliability, real vendor charges/cancellation and production security were not tested.

Remaining release gaps: F1; local filesystem only; crash/orphan cleanup and failed-unlink recovery lack a production reconciler; historic snapshots retain deleted metadata; exports contain context and an internal review actor ID, so external-export minimization needs an explicit policy. Current private permissions and post-delete API denial are not a complete erasure/retention design. The cleanup/recovery gaps here are code-inspection findings, not newly fault-injected production incidents. Global abuse/cost limits, real receipt/currency accounting and operational recovery remain unverified for real providers. No compliance certification is inferred.

## Precise proposal: MKT-CREATIVE-02 — offline acceptance hardening only

1. **Source integrity:** verify bytes against approved source hashes before serving/using them; reject changed files before creating an approvable result; add tamper/missing-file/atomic-write/fault tests. Preserve source and output hashes separately.
2. **State and disclosure:** make expired attachment/review availability truthful immediately; burn explicit mock/non-AI labeling into PNGs; keep manual publication and human-review binding. Evaluate only the specific mobile discovery issue with the owner; preserve Green B.
3. **Recovery/privacy:** design and test idempotent orphan/unlink/crash reconciliation, export-field minimization and retention/erasure against synthetic local data. Unknown vendor costs must never be automatically released as zero. No remote storage or paid adapter in this scope.
4. **Coverage handoff:** establish an owner-approved, public-safe portable union of Human QA and Creative security tests without copying coordinator keys, scores or reviewer identities into bundles. Keep the 53 QA cases isolated until authorized; do not replace v1/v2 contracts or start another engine.

Exit gates: F1–F3 closed with regression tests, accessible/reachable review/export at all widths, audited recovery and retention semantics, shared-suite reconciliation still clean, 117 protected files intact, explicit owner visual acceptance. Independent German editorial/SME review remains a separate required human action. Only after those gates may the owner separately authorize scoping a bounded live experiment. **MKT-CREATIVE-02 would authorize zero model calls/spend; Seedance controls remain absent.**

## Handoff

Reproduction commands are in `REPRODUCE.md`; exact additive files and preservation hashes are in `AUDIT-FILES.txt` and `preservation-evidence.json`. Existing Creative implementation/evidence was not rewritten. No commit, push, merge, deployment, CITYWALK change, real email/customer data, external reviewer contact or public access enablement occurred.
