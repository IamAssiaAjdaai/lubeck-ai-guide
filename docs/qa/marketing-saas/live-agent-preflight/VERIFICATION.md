# Wirkfaden live-agent preflight: local verification

Candidate: existing worktree, branch `feat/wirkfaden-mvp-integration-20261102`, HEAD `bc263a684d2e83b975780bdec2b5471ec45a0d82`, with preserved local changes. No staging, commit, push, billing, provider call, or deployment. No CITYWALK, D2, SQL migration, auth configuration, or Vercel changes.

- Loopback Marketing CI: 20 stages passed. Unit and security: 321 passed, 0 failed, 110 excluded by the no-database run. PostgreSQL suite: 140 passed, 0 failed, 1 intentionally routed to isolated admission DB. Dedicated provider-shaped admission test: 1 passed, 0 failed, 4 excluded by the test filter. The follow-up run with added timeout and unknown-charge assertions also passed (1/0/4).
- Chromium: both authenticated journeys passed (1,962 and 1,973 checks), as did PDF intake (26), closed registration (30) and the existing D2 demo (271). The checks covered 1440, 1024, 768, 390 and 375px, including automated axe, saved exact-version exports, independent accounts and cross-tenant denials. The workspace downloads a sanitized local evidence note and feedback without making external requests.
- API/UI/core typechecks, Marketing lint/build, migration idempotency, and isolated database integrity passed. No fresh host/CITYWALK or GitHub CI run is claimed.
- Local evidence: `/private/tmp/wirkfaden-beta.GYfUnC/release/evidence/summary.json`; browser screenshots in `workspace/screenshots` and `workspace-second/screenshots` beneath that evidence folder. Additional timeout run: `/private/tmp/wirkfaden-beta.GYfUnC/timeout-gate.log`. Synthetic owner sign-in was verified against the separate mock-only preview at `http://127.0.0.1:3628/auth`.
- Before-edit diff and untracked hashes remain in the private QA directory. Of 120 previously untracked files, only the intended TesterGuide changed. No private review or account artifacts are included in this delivery.

The provider-shaped test exercises the real workspace, DB, budget and V2 assembly wiring with authored responses. The running preview uses local templates and mock composition. Neither demonstrates live German copy quality, vendor entitlement or actual billing. Independent human acceptance remains pending.

Files changed in this step:

- API: `config.ts`, `copywriting-v2.integration.test.ts`, `copywriting-v2.prompt.ts`, `pack.contract.ts`, `pack.prompt.ts`, `packs.ts`, `server.ts`, `store.ts`, `workspace-packs.ts` under `apps/marketing-saas-api/src/`.
- UI: `CompetitorWorksheet.tsx`, `PackWorkspace.tsx`, `PilotApp.tsx`, `TesterGuide.tsx`, `api.ts` under `apps/marketing-saas/src/`.
- Test/launch harness: `scripts/marketing-consolidate-browser.mjs`, `scripts/marketing-consolidate-ci.mjs`, `scripts/marketing-consolidate-local.mjs`.
- Handoff: `PRIVATE-BETA.md` and this file.

GO: local owner preview and review of the bounded synthetic evaluation plan. NO-GO: execution without separate owner authorization, real-business data, external beta rollout, real image output, and production release. See [activation steps, cost limits and beta gates](PRIVATE-BETA.md).
