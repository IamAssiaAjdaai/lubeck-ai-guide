# MKT-CONSOLIDATE-01 — local integration report

23 October 2026. **PASS for preserving and locally reviewing the consolidated Marketing application. BLOCKED for integration/merge/release.** No commit, staging, push, PR mutation, merge, cleanup, provider activation or deployment performed. No real emails, customer data, billing or paid API calls.

## Exact candidate and scope

- Branch `codex/mkt-consolidate-01`, uncommitted candidate on verified live `develop` **d080f5186572df2c8d2e8a39d255a6a8be1f59bb**. `main` **88191e77e55a489804c49bccccf6307b5876b41d** unchanged.
- One owner-requested integration checkout: `/Users/assia/.codex/worktrees/marketing-consolidate-01/lubeck-ai-guide`. Source worktrees remain intact. The old stack is a source baseline, not the integration branch base.
- Canonical local application: **http://127.0.0.1:3208/**; API loopback3209; new isolated synthetic PostgreSQL loopback55508, `marketing_consolidate_01`. No remote DB/storage access. Services left running, registration CLOSED.
- Reused actual Concept A, auth/tenants, Brand Context, v1 Pack editor/history, Creative/Media/Brand Kit and exports from Creative's 4810ce79-based dirty checkout; D2 and curated demo from the landing's same-HEAD dirty checkout. D2 photo assets/CSS and workspace CSS are byte-identical to their selected local source.
- Mobile Core/iOS/Android and CITYWALK Public/Admin implementation: not applicable. CITYWALK source, migrations, mobile and infrastructure paths have zero candidate changes. Shared root dependency/ESLint/ignore changes are explicitly listed; this is not a wholesale merge of #420.

## PR truth and safe source selection

33 relevant title-matched Marketing PRs plus the explicitly required host build fix are captured in `PRS.json` (34 total including #408). Search returned51 matches, below100 limit; non-Marketing matches are surrounding CITYWALK tracks, not extra SaaS candidates. 16 are merged, 5 closed unmerged,13 open Drafts. `PR-SOURCE-COVERAGE.json` compares actual changed-path bytes, including moved intake paths; ancestor checks alone are not preservation proof. `UPSTREAM-CI.json` contains exact-head first-page PR workflow responses; an empty response is unverified, not success. No new candidate CI exists without commit/push.

| PR | Current state | Head | Current base | Consolidation treatment | Exact-head workflow evidence |
| --- | --- | --- | --- | --- | --- |
| [#364](https://github.com/IamAssiaAjdaai/lubeck-ai-guide/pull/364) | Open Draft, unmerged | `5cad236cf366` | `develop` | Separate CITYWALK internal CMS; exclude | CI: failure, Validate Cloudflare vinext build: failure, Database restore drill: failure |
| [#383](https://github.com/IamAssiaAjdaai/lubeck-ai-guide/pull/383) | Open Draft, unmerged | `d8fd10b2a805` | `develop` | Source reused/evolved; old design routes inactive | CI: failure |
| [#385](https://github.com/IamAssiaAjdaai/lubeck-ai-guide/pull/385) | Open Draft, unmerged | `268f2e2e40b2` | `codex/marketing-saas-onboarding` | Source reused/evolved; old design routes inactive | No PR workflow returned (not a pass) |
| [#386](https://github.com/IamAssiaAjdaai/lubeck-ai-guide/pull/386) | Open Draft, unmerged | `699a63ea31c1` | `codex/marketing-saas-auth-ui` | Source reused/evolved; old design routes inactive | No PR workflow returned (not a pass) |
| [#406](https://github.com/IamAssiaAjdaai/lubeck-ai-guide/pull/406) | Open Draft, unmerged | `a60e64126db8` | `develop` | Required functional foundation reused | Database restore drill: success, Validate Cloudflare vinext build: success, CI: success |
| [#407](https://github.com/IamAssiaAjdaai/lubeck-ai-guide/pull/407) | Open Draft, unmerged | `52d4e455a905` | `codex/mkt-mvp-01-safe-intake` | Required functional foundation reused | No PR workflow returned (not a pass) |
| [#408](https://github.com/IamAssiaAjdaai/lubeck-ai-guide/pull/408) | Open Draft, unmerged | `90c7ebdaefc8` | `develop` | Separate host fix; use approved #402 helper naming, not duplicate content.tsx | CI: success, Database restore drill: success, Validate Cloudflare vinext build: success |
| [#409](https://github.com/IamAssiaAjdaai/lubeck-ai-guide/pull/409) | Open Draft, unmerged | `40d7bc787160` | `codex/mkt-mvp-02-local-pilot` | Required functional foundation reused | Independent Marketing SaaS: success |
| [#411](https://github.com/IamAssiaAjdaai/lubeck-ai-guide/pull/411) | Open Draft, unmerged | `f1986fdb4018` | `codex/mkt-mvp-03-marketing-packs` | Source reused/evolved; old design routes inactive | Independent Marketing SaaS: success |
| [#414](https://github.com/IamAssiaAjdaai/lubeck-ai-guide/pull/414) | Open Draft, unmerged | `3289e31dfafb` | `codex/mkt-ux-01-conversion-journey` | Source reused/evolved; old design routes inactive | Independent Marketing SaaS: success |
| [#415](https://github.com/IamAssiaAjdaai/lubeck-ai-guide/pull/415) | Open Draft, unmerged | `684aa76ff871` | `codex/mkt-brand-01-concepts` | Source reused/evolved; old design routes inactive | Independent Marketing SaaS: success |
| [#417](https://github.com/IamAssiaAjdaai/lubeck-ai-guide/pull/417) | Open Draft, unmerged | `7e6706136276` | `codex/mkt-brand-02-green-system` | Research only; no active generator integration | Independent Marketing SaaS: success |
| [#420](https://github.com/IamAssiaAjdaai/lubeck-ai-guide/pull/420) | Open Draft, unmerged | `4810ce7986be` | `codex/mkt-ai-qa-01-offline-acceptance` | Research only; no active generator integration | Independent Marketing SaaS: success |

Merged earlier shared-core/internal work: #282, #360, #359, #334, #332, #285, #278, #273, #267, #362, #340, #337, #287, #339, #284, #341. Its current shared code is already in develop; no second import. Closed unmerged: #225, #263, #226, #218, #264; do not infer source loss or duplication merely from closure. `PRS.json` retains each full SHA/base/state and `PR-SOURCE-COVERAGE.json` records exact comparisons. #364 is an independent CITYWALK staff Brand Workspace, not SaaS owner auth. #408's8 host/migration files are intentionally excluded; its helper naming must be reconciled with approved #402 in the host track.

## One runtime and routes

| Route/action | Actual behavior |
| --- | --- |
| `/` | Selected D2 photography/composition and immediate curated demo; authenticated owner redirects to Übersicht |
| Demo ansehen | No login/model choice; three fictional Glanz Büroservice posts, local edits/reset, exact reviewed Markdown export, no tenant writes |
| `/auth` | Existing Better Auth login/reset; existing verified test accounts; no signup control when registration closed |
| Jetzt starten · Testkonto anmelden / Login | Existing `/auth`; explicitly no booking or public signup promise |
| `/workspace` | Existing Concept A Übersicht, owner session required |
| `/workspace?view=campaigns/contents/projects/usage` | Finite allowlisted view; company/facts/Media/Brand Kit, saved drafts, Pack creation/edit/review/export, usage |
| `/rechtliches` | Existing gated legal status only; no published operator/legal approval |
| `/design/*`, unknown | Unavailable page, no competing landing/auth/design-study runtime |
| `/api/auth/*`, `/api/projects/*` | Existing independent Marketing API; verified-session/tenant authority unchanged; signup additionally server-denied by default |

Login accepts only the finite `/workspace` destination/views; removes extra query parameters and rejects external/protocol-relative/ambiguous URLs. Logout clears company/Pack session UI and returns to auth. Saved content remains in PostgreSQL; relogin/resume and company selection are verified. Existing draft/history and exact-version review/export contracts remain active. Public demo state stays isolated in browser memory. Token reset links are not treated as arbitrary destinations.

Registration is **default closed**, including direct API POST403. Local QA registration additionally requires `MARKETING_DEMO_MODE=true` AND `MARKETING_LOCAL_REGISTRATION_ENABLED=true`; it was enabled only for synthetic test setup, then disabled and reverified in the final running app. This is a narrow safety addition; no public onboarding/billing activation.

## Reuse, archives and dependency graph

```mermaid
graph TD
 D[develop d080f518] --> C[Canonical Marketing consolidation candidate]
 I[406 intake] --> A[407 independent auth and tenants]
 A --> P[409 v1 Packs]
 P --> U[411 UX]
 U --> B[414 / 415 brand foundation]
 B --> Q[417 / 420 offline research only]
 B --> L[Local Concept A + Creative 01–04C]
 L --> C
 R[Local D2 + MKT-DEMO-01] --> C
 H[117 private Human Review files] -. preserved; never copied .-> Q
 F[Separate approved host route/build resolution] -. prerequisite for full host gate .-> C
 C --> O[Owner visual/source review; then separately authorized commits/push]
```

- Exactly one API, auth provider, tenant store, Brand Context and Pack editor. v1 contract/provider/prompt/persistence source files match4810ce79; v2 remains `qa-v2/`, imported only by offline tests/runners. Neither authored fixtures nor curated demo validate real AI quality.
- Existing additive SaaS migrations0000–0006 reused unchanged. New consolidation adds no migration or CITYWALK DB operation.
- Intake: move the exact reviewed bounded #406 implementation into `apps/marketing-saas-api/src/intake/`; update only SaaS imports. This removes the SaaS runtime import of CITYWALK's private tree while leaving CITYWALK untouched. Its11-file snapshot (incl tests) has explicit source hashes. The old host implementation remains; future shared extraction/host forwarding is a separate owner-reviewed task, not a claim that maintenance duplication is gone.
- D1 stays in its preserved original worktree/private backup. Green B, old App/AuthPreview/brand studies remain archived source/history and are unreferenced by the canonical router. No archive deletion or new design experiment.
- Historical QA is not wholesale copied. Only already-public v1/v2 reproducibility fixtures and disabled Creative proposal required by tests are retained. Raw auth logs, mail, generated credentials, coordinator keys, reviewer identities, private scorecards and private hashes remain outside distributable materials.

## Direct local verification

- Full unit gate: **1726 passed,0 failed,238 skipped**. Skips include separately enabled DB/host integration suites; they are not passes. `TESTS.json` lists results by actual file.
- All10 selected Marketing/Creative DB files: **117 passed,0 failed,0 skipped** (includes existing unit portions of `creative.test.ts`; do not sum this with unit totals as unique tests). Tenant/auth/unauthorized asset, stale source/approval/version, expired/deleted media, integrity/race/recovery, quotas/concurrency/idempotency/unknown charges and intercepted HTTP cases preserved.
- Focused route/demo gate: **23 passed** (unsafe redirects, explicit double registration gate, curated themes/edit/reset/exact export). The added DB registration-denial case is included in117.
- Actual authenticated browser journey: **257 checks**, all four widths. Company/facts, pre-quota insufficiency, three-post edit/history/review, text-only ZIP, mock image attach/rebind, campaign ZIP, Media upload/rights/Brand Kit, anonymous asset denial, usage, logout/login/resume and unsafe redirect denial.
- Public curated demo: **271 checks**,1440/1024/768/390/375, exact reviewed Markdown, keyboard/reset/session edits, honest fictional labels, optional images, no external requests. One same-origin session lookup now belongs to the canonical landing; no tenant writes/provider calls.
- Final closed-runtime browser: **25 checks**, four widths, actual signup403/no signup control, protected-route denial, inactive historical routes, persisted owner session after restart. Screenshots and axe outputs in `closed/`.
- Automated WCAG-tag axe checks:0 violations in tested landing/demo/auth/workspace states; incomplete categories retained. Keyboard behavior checked. No real-device/screen-reader certification or measured usability/conversion claim.
- API and Marketing UI TypeScript PASS; final Vite build PASS. Repository lint0 errors/11 warnings (8 existing host warnings plus3 inherited nativeimg advisories). New integration files have0 lint errors/warnings.
- Seven additive DB migrations PASS; rerun idempotent; DB integrity verify PASS. Host DB generation/migration/verification not applicable: no host schema or DB changes and no production access authorized.
- **Host full TypeScript BLOCKED** after proper Next type generation by existing illegal `GenericCityContent`/`GenericPlaceContent` page exports on clean develop. **Host webpack build BLOCKED** by Google Geist/Geist Mono download denied by offline network guard. Neither is represented as a Marketing regression or a pass. Do not import #408's conflicting helper names or edit CITYWALK here.

Reproducible current evidence: `TESTS.json`, `workspace/BROWSER-RESULTS.json`, `demo/RESULTS.json`, `closed/RESULTS.json`. New output paths preserve historical QA. Screenshot index: `SCREENSHOTS.md`. Actual images were inspected at desktop and mobile; photography/editorial layout and selected workspace spacing retained.

## Preservation, privacy and cleanup

`PRESERVATION.json`: **117/117** protected Human Review hashes match the preserved prior baseline; **1209** pre-existing dirty files across all existing checkouts match,0 changed. Creative713, landing239, Human115 Git-visible dirty files remain intact; the protected117 and dirty115 are different inventories. No staging in any source checkout. Private mode0700/0600 backups/manifests are outside Git. They are local preservation, not immutable/off-device backup.

`WORKTREES.json` inventories33 original entries (26 existing,7 missing/prunable) and exact HEADs; the single new integration worktree is additional. `LOCAL-COVERAGE.json` records same-path dirty-file byte coverage and explicit holds; its uniqueDirtyBytes count means uniqueness among inventoried dirty entries, **not** proof of uniqueness versus committed history. `PR-SOURCE-COVERAGE.json` performs the separate committed-file comparison. These definitions prevent unsafe cleanup by count alone.

**Cleanup authorized now: none.**

| Candidate | Evidence and recommendation |
| --- | --- |
| Creative, landing, Human Acceptance, older dirty onboarding/auth/intake | Unique dirty files still exist. HOLD; preserve originals/private backups; no closure/removal |
| Clean AI/brand/MVP/auth-backend checkouts | Their exact committed heads are preserved in Git/PRs; optional future checkout archival only after successor commit/hash review and owner approval. No deletion now |
| #364 staff workspace | Separate product scope; HOLD; never treat as superseded SaaS auth |
| #408 / duplicate host helpers | Excluded here; keep until approved #402-named integration/test proof, separate host review |
| #383/#385/#386 and old landing studies | Proposed functionally superseded routes, not remotely superseded PRs. Close only after canonical commit/CI/owner acceptance and explicit closure authorization |
|7 stale temporary worktree registrations | Original directories are missing; no filesystem/source proof from this task. HOLD metadata; do not prune |

No private coordinator key, independent scorecard, reviewer identity or credentials was copied into the canonical source/evidence allowlist. Targeted scan results in `PRIVACY-SCAN.json`; synthetic test sentinels are distinguished from usable credentials. Scan is not a mathematical confidentiality proof; owner should inspect exact future staged files. Raw ZIP exports remain local QA evidence and are excluded from proposed public documentation commits.

## Ordered proposed integration plan — NOT EXECUTED

1. **Host prerequisite separately:** resolve approved #402 CityPageContent/PlacePageContent helper integration versus #408/#409 naming; retain host tests/migration evidence, restore a green host full gate without changing this SaaS source selection. Do not merge CI-only #413/#423. No CITYWALK change authorized in this task.
2. **C1 runtime on develop:** coupled existing independent API/auth/tenants/migrations/private Creative stack + Concept A + D2/demo assets + canonical routing and closed registration + dependency/ignore changes. Exact allowlist in `COMMIT-PLAN.json`. Keep intertwined final service contracts together; don't cherry-pick all historical branches. No private QA or v2 activation.
3. **C2 verification:** existing/adapted offline tests and public reproducibility fixtures, route/gate tests, local offline runner/browser harnesses. Keep v1/v2 research isolated; public upstream fixtures retain exact committed hashes. DependsC1. CI workflow modernization must replace obsolete Green/concept route assertions with these canonical journeys, retaining security/DB/reproducibility checks; it is a required follow-up before PR merge, not silently passing old CI.
4. **C3 review evidence:** curated report/aggregate results, public-safe screenshots/source coverage and exact hashes. Exclude raw mail/auth state/exports/private backup inventories and all Human Review materials. DependsC1/C2. Inspect screenshots and redacted paths before publication.
5. Owner authorizes **specific local staging/commits** only after reviewing these allowlists/final hashes. Then separately authorize **push and one Draft consolidation PR targeting develop**, with automation/deploy hooks verified disabled first. Rerun exact-commit CI and owner visual/auth/device acceptance. No PR/branch closure implied.
6. Only after canonical history/coverage and owner approval, consider closing superseded older PRs unmerged and archiving redundant clean checkouts one at a time. Never merge all8 stacked drafts as a shortcut.

**Remaining gates:** host type/build resolution; canonical exact-commit CI/workflow adaptation; owner visual acceptance; independent human editorial/SME review; legal/name/retention/operations and provider liability approval; real-device/assistive-technology checks where required. External paid pilot and live providers remain **NO-GO**. Offline transport tests are not evidence of real-provider operation.

## Local reproduction

Supply isolated loopback PostgreSQL URL and auth secret from private environment, never Git. `MARKETING_ORIGIN=http://127.0.0.1:3208`, `MARKETING_API_PORT=3209`. Keep `MARKETING_LOCAL_REGISTRATION_ENABLED=false` (default). Run:

```sh
npm run marketing:db:migrate
npm run marketing:db:verify
npm run marketing:demo
```

The canonical runner forces text/image mock mode, strips inherited provider-key variables, forces real transport/spend approvals off and installs the outbound guard. It allows local image mocks with the all-image kill switch off, as explicitly approved; live transport has separate disabled gates. Ctrl-C stops this runner's UI/API; do not stop other Docker containers. The isolated test DB container is `marketing-consolidate-01-qa`; `docker stop marketing-consolidate-01-qa` stops only that DB, preserving its filesystem. No container/volume removal.

Browser harnesses require explicit local synthetic setup; `MARKETING_MAIL_DIRECTORY` points to a private sink, `MARKETING_QA_STORAGE_STATE` optional private owner session. No credentials are included. Raw local command logs/results/config remain in a private scratch directory and are not commit candidates. Worktree/source reports refer to exact current uncommitted bytes; there is deliberately no new implementation commit SHA.
