# MKT-CREATIVE-01 — Implementation and owner review

2026-10-22. **Implemented and verified locally; not committed, pushed, merged or deployed.**

Worktree: `/Users/assia/.codex/worktrees/marketing-creative-01/lubeck-ai-guide`  
Branch: `codex/mkt-creative-01-foundation`  
Exact base/unchanged HEAD: `4810ce7986bed93dc8b37ce83c299cb66650db2f` (Draft PR #420).
The approved #414 prototype, #415 green application and #417 offline acceptance commits are verified ancestors. No unrelated branch or existing worktree was changed.

## Delivery status

| Status | Delivered |
| --- | --- |
| Implemented locally | Versioned Brand Kit; read-only confirmed business context; private source media upload/preview/metadata/rights review/delete; default-off Creative Studio inside the real Pack workspace |
| Implemented locally | Post selection, objective/aspect, grounded brief, procedural mock image, deterministic logo/font/demo overlays, paired image/text review, exact-version attachment, private history and manual PNG + provenance/text JSON export |
| Implemented locally | Separate bounded image/video attempt and cost ledgers; durable idempotent reservations, concurrency, unknown-cost holds across UTC month rollover, cancellation/expiry and explicit retention sweep |
| Implemented/tested internally | Mock video queued/processing/completed/failed/cancelled/expired lifecycle, status retrieval, late output discard and reconciliation semantics; private **manifest**, not playable video |
| Prepared interfaces/design | Future Flare/Sunburst image port and Seedance async port; trusted cost receipts, polling/backoff, production storage/retention and bounded experiment plan |
| Blocked pending separate approval | Real provider implementation/calls, paid experiments, playable generated video, public controls/pilot, production storage, commercial release and deployment |

The existing v1 Pack persistence/API contracts, v2 research, auth, tenant boundaries, text quotas, source provenance and manual text export remain intact. No engine redesign or change to the approved green landing/authentication was made.

## Actual application evidence

These are real local browser screenshots. Business, logo and output are explicitly synthetic QA material; the illustration is an authored procedural mock, not AI-generated photography.

| Width | Creative result in app | Complete Creative panel | Brand Kit + private media | Preserved landing |
| --- | --- | --- | --- | --- |
| 1440 | [Desktop](screenshots/creative-result-1440.png) | [Panel](screenshots/creative-workspace-1440.png) | [Kit/media](screenshots/brand-kit-media-1440.png) | [Landing](screenshots/green-landing-1440.png) |
| 768 | [Tablet](screenshots/creative-result-768.png) | [Panel](screenshots/creative-workspace-768.png) | [Kit/media](screenshots/brand-kit-media-768.png) | [Landing](screenshots/green-landing-768.png) |
| 390 | [Mobile](screenshots/creative-result-390.png) | [Panel](screenshots/creative-workspace-390.png) | [Kit/media](screenshots/brand-kit-media-390.png) | [Landing](screenshots/green-landing-390.png) |
| 375 | [Small mobile](screenshots/creative-result-375.png) | [Panel](screenshots/creative-workspace-375.png) | [Kit/media](screenshots/brand-kit-media-375.png) | [Landing](screenshots/green-landing-375.png) |

[Approval invalidated after a saved text change](screenshots/stale-review-375.png). Existing editor/history/Markdown export evidence is in `browser/` and `product/`. `browser-results.json` binds the final screenshots/journey to the reviewed output hash and the two exact sample export files.

## Executed verification

| Check | Actual result |
| --- | --- |
| Full repository `npm run test:run` | **1,625 passed, 179 skipped**; 241 files passed, 22 skipped. DB cases skipped here were executed explicitly below. |
| Focused Creative suite with new isolated PostgreSQL | **28/28 passed**, including cross-tenant and viewer denial; MIME/magic/size/dimensions/animation; private storage; stale facts/text/kit/assets; output hashes; duplicates/concurrency; cancellation races; expiry/errors; budget overruns and cross-month holds |
| Unchanged Marketing SaaS auth/Pack/offline integration suite | **28/28 passed** against the new synthetic DB via a temporary loopback-only port forwarder; older QA database not used |
| Existing full authenticated browser journey | **PASS**: local sink verification, intake, confirmed facts, Pack, editor, immutable versions, history, manual Markdown/clipboard export |
| New Creative browser journey | **30 checks PASS**: actual upload → source review → kit → mock → paired review → attachment → export, output-hash verification, HTTP rejection/private access, stale approval and unchanged text quota |
| Responsive + accessibility | **1440/768/390/375px PASS**; no horizontal overflow; axe WCAG A/AA: **0 automated violations at all four widths**; no browser JS errors or external request attempts |
| Root lint | **0 errors, 10 warnings** (includes two native-image warnings for this Vite UI; no Next image dependency introduced) |
| Final targeted lint | **0 errors**; private native previews intentionally use normal image elements |
| TypeScript | Root, SaaS UI and SaaS API **PASS**; root route helper types generated by Next build |
| Builds | Root Next webpack build **PASS** with synthetic build-only settings; actual Vite SaaS build **PASS** |
| Schema drift | Root `db:generate`: **no schema changes** |
| SaaS migration + verify | Optional fifth migration applied; repeat migration/checksums and version/ledger integrity verification **PASS** |
| Explicit retention command | `CREATIVE_QA_EXPIRY_SWEEP_OK` on this task's synthetic DB |
| Whitespace | `git diff --check` **PASS** |
| Preservation | **117/117 prior uncommitted human acceptance files unchanged**; 30 protected v1/v2/green/auth source files byte-identical to baseline |

Exact logs are in `test-evidence/`; browser/axe detail is in `browser-results.json`. Commands, fixture setup, the isolated test-port forwarder and build caveats are in [REPRODUCE.md](REPRODUCE.md). Root CITYWALK `db:migrate`/`db:verify` were deliberately not pointed at a CITYWALK DB; the affected SaaS subsystem uses its own tested migrator/verifier. No CI/Preview/deployment evidence is claimed for this uncommitted branch.

During verification, canonical hashing across JSONB round trips, busy-state media editing and 375px intrinsic form widths were fixed. The harness also now waits for a newly rendered asset and loaded image pixels rather than racing prior DOM state/Chrome response-body retrieval. All final journeys passed after these corrections. Upload validation additionally rejects active-format spoofing before native parsing and bounds normalized private files to 8 MiB.

## Security and product boundaries

Every operation uses the existing verified session and project membership checks. Mutations retain exact-Origin enforcement. Viewer writes and cross-tenant media/job/Pack access fail closed. Files stay outside public/Vite roots with opaque keys, 0700/0600 permissions and private authenticated reads. No storage key, local storage path or secret is returned as a public URL. Metadata/source changes remove approval; deletion revokes access first. Exports revalidate current context, saved text, kit, assets and exact output hash. Synthetic/demo labeling is burned into exported pixels and included in JSON.

There is no paid image/Seedance SDK/client, provider selector, public lead collection, billing change, real email transport or automatic publishing. The local runner forces mock/demo mode and blocks non-loopback networking even if a key is inherited. The browser blocks external origins. New source and review artifacts contain synthetic data; prior private coordinator/reviewer files were neither copied nor published.

## Remaining limitations and owner gates

- Image quality is **not evaluated as real model output**: mocks are abstract geometry, not business-specific photographs. Existing German v1 template/copy limitations and outstanding human editorial/SME review remain unchanged. No human scores or timings were invented.
- Video is an interface and internally driven mock lifecycle. It has no live scheduler/vendor polling, encoded video output or customer generation control. Those remain blocked.
- Rights/source facts are human declarations, not independently verified truth. No lexical/visual algorithm is claimed to guarantee factual correctness.
- Storage is private local filesystem QA, not production object storage. Automated orphan reconciliation, operational crash recovery, global abuse budgets, production rate controls, long-term retention/erasure and vendor receipt verification need security/E2E approval before a real integration. Output access expires after 24h; cleanup is an explicit command.
- Simulated reservations (€0.10 image / €0.50 video) are **not vendor prices or billing**. Actual provider spend in this sprint: **zero**. Future unknown charges must remain reserved until trusted reconciliation.
- Owner visual/product acceptance is pending. No public signup/pilot, billing, release, merge or deployment is authorized by these local results.

[ARCHITECTURE.md](ARCHITECTURE.md) contains the exact quotas/cost policies, async cancellation/expiry design and a separately approved bounded image experiment proposal (at most 3 synthetic requests, proposed €3 total ceiling, subject to verified worst-case pricing). It authorizes no spending. Seedance remains separately gated.

**GO:** local mock foundation and owner review. **NO-GO:** live providers, public pilot or commercial release.

## Files and handoff

[CHANGED-FILES.txt](CHANGED-FILES.txt) is the exact changed-file inventory, including all screenshots/logs. [SOURCE-SHA256.json](SOURCE-SHA256.json) records the uncommitted source snapshot. The architecture and reproducibility documents explain each additive schema/API change.

Review locally at `http://127.0.0.1:3168/` (API 3169; isolated synthetic PostgreSQL 55499). The Creative flag is enabled only in that explicit QA runner; default configuration stays off. Auth uses local synthetic accounts and file-sink verification.

No commit, push, PR creation, merge, deployment, real AI call, credit spending or external reviewer contact was performed. Prior #420 human handoff files and existing worktrees remain preserved. The next owner action is review of these local artifacts; publishing or real-provider work requires separate explicit authorization.
