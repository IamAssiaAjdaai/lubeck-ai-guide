# Wirkfaden local MVP stabilization

## Baseline and scope

The owner-named checkout is on `feat/wirkfaden-mvp-integration-20261102` at `bc263a684d2e83b975780bdec2b5471ec45a0d82`. Remote develop was observed at `5b09183a30ddaa5f29122ef03e7256de170c90a9`. The historical integration branch had no corresponding remote ref. The checkout already contained an uncommitted offline paragraph-formatting fix and regression test. Those changes remain intact. The pre-existing private review key and backup files are outside the delivery.

## Implementation

- The campaign plan shows matching hook/CTA excerpts for each approved post. When an excerpt no longer matches the post boundary, the plan points to the approved post file and the editor explains where to reconcile the fields. The export preserves the saved post body. Legacy literal paragraph markers are recognized for excerpt comparison without rewriting saved content.
- A text-only approval can carry forward in the same database transaction when the post text, its hook, the common CTA and business context remain unchanged and the old approval hash matches. Approvals involving an image require re-review. Old exports and calendar publication confirmations still require the current saved version. No schema change.
- Failed generation retains an estimated cost when provider usage is unknown. Known usage is priced before content validation, and a known overrun retains the higher estimate and trips the global stop. Partial V2 output never becomes a saved Pack.
- Migration verification recognizes the already committed calendar migration, checks required migration names and retains checksum verification. Calendar data and its drawer state are scoped to the selected company. The project switch clears the old Pack selection.
- CI now includes existing Copywriting V2 and claim-policy database tests. Browser automation follows the actual strategy confirmation and current workspace navigation. A mobile contrast failure on a selected company button was corrected.

## Workflow and release gates

Existing capabilities exercised locally include independent auth, confirmed business facts, strategy input and exact revision binding, deterministic three-post generation, versioned edits and human review, private media and mock image re-review, calendar planning and manual export. See the verification record for outcomes. The local default planner still uses templates, and Copywriting V2 is exercised with injected responses. Semantic factual correctness, natural German live-model output and human editorial effort remain unverified. The current review controls and claim rules cannot establish complete semantic truth.

Production release and a paid pilot remain NO-GO. Before a closed release, repeat the offline suite against the reviewed candidate, validate production-shaped storage and retention in an isolated environment, and obtain SME/editorial acceptance of complete Packs. For live quality evaluation, use the existing blind fixture corpus with separate owner approval of exact model, request count, verified pricing, maximum liability, hold/reconciliation and rollback. Stop on uncertain charges or unsafe output. Competitor research, external publishing and analytics remain future scope. No deployment, publication, migration of an existing database, paid call, or CITYWALK change is included.

## Verification

- Broad offline repository test run: 2,004 passed, 0 failed, 264 skipped. This run preceded the migration verifier and contrast corrections, which the later Marketing gate covers.
- Marketing-only run: 315 passed, 0 failed, 106 skipped. PostgreSQL: 137 passed, 0 failed, 0 skipped across 13 suites on a fresh loopback-only PostgreSQL 16 container.
- Marketing API/UI/core TypeScript, Vite build, lint (0 errors, 5 existing image warnings), migration rerun and integrity on all eight committed migrations passed.
- Authenticated Chrome: 1,870 checks passed, including sign-up through a local mail sink, recovery, strategy confirmation, post editing, historical read-only mode, private media, ZIP/clipboard, calendar scheduling and focus restoration, logout and session re-entry. PDF intake: 26 checks passed. Automated axe and responsive checks covered 1440, 1024, 768, 390 and 375 CSS pixels for captured states.
- Manual screen-reader use and physical-device QA were not performed. PDF size and malformed file cases ran. The configured wall-clock timeout was inspected, but a real parser timeout was not deliberately induced.
- The existing Marketing CI runner is the local reproduction entry point. Use a fresh disposable Marketing database and the instructions in the Marketing API README. No host build, CITYWALK database commands, or remote GitHub Actions were run for this local revision.
- Raw evidence lives under `/private/tmp/wirkfaden-master-qa-evidence`. The separate CI private directory contains session, mail and test-account data and is excluded. No files were staged or committed.
- Final canonical run passed all 17 stages, including closed registration (30 checks) and the unchanged D2 demo (271 checks). The final summary is at `/private/tmp/wirkfaden-master-qa-evidence/acceptance/summary.json`. The disposable database container and browser services were stopped after acceptance.
