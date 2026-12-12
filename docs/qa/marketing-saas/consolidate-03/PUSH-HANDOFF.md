# MKT-CONSOLIDATE-03 — verified push and one Draft PR

PASS: the authorized branch was pushed normally and exactly one Draft PR created. No commit rewrite, force-push, tag/other-branch push, merge, deployment, old PR closure or production change.

- Draft PR: https://github.com/IamAssiaAjdaai/lubeck-ai-guide/pull/425
- Remote branch: https://github.com/IamAssiaAjdaai/lubeck-ai-guide/tree/codex/mkt-consolidate-01
- Base: develop, d080f5186572df2c8d2e8a39d255a6a8be1f59bb.
- Head: codex/mkt-consolidate-01, 3d34f1103c3b9cf4e4850903a0d01d29f9c6a7f2.
- Application commit: edc5226f8ee9096a17d129c026a5af0744419a4e,158 files.
- Documentation commit: 3d34f1103c3b9cf4e4850903a0d01d29f9c6a7f2,17 files.
- Total:175 distinct files;29,048 additions/245 deletions. The final SHA is unchanged from owner authorization.

## Base and overlap

Actual merge-base with develop AND every head in #406→#407→#409→#411→#414→#415→#417→#420 is d080f5186572df2c8d2e8a39d255a6a8be1f59bb. Develop is0 ahead / this branch2 ahead. All historical heads are divergent alternatives, not ancestors of this consolidation. Using #420 as base would create a misleading661-file direct comparison, including removals of intentionally excluded historical evidence/host changes. Develop produces exactly the intended two commits and175-file diff.

No merge conflict reported by GitHub. Functional code overlaps the earlier drafts by design; do not merge both alternatives without source/schema/lockfile reconciliation. Intake/auth/v1 Pack source is incorporated, so separate merges of #406/#407/#409 are not prerequisites. #411/#414/#415 foundations are reused while D2/Concept A supersede active historical presentation. #417/#420 research remains excluded. All earlier PRs/worktrees remain intact and open.

## Verification and privacy

Correct repo/worktree/branch/HEAD; clean tracked tree and empty index. All319 pre-push held files match their recorded hashes;260 are original inventory exclusions and59 are previously documented local acceptance additions. All117 protected Human Review files reverified unchanged. New history contains no actual local DB/auth/session/login credentials, provider/private keys, operator-home paths, private Human artifacts or raw QA bundles. No CITYWALK source/mobile/Drizzle/workflow/infrastructure changes. No new staging or commits during this task.

Vercel Git deployment is explicitly disabled in inherited vercel.json. Repository automatic workflows validate/build/dry-run only; push trigger is main-only, while this Draft PR triggers host validation. Nothing was deployed. No live AI, spending, signup, billing or public pilot activation.

## CI and blockers

Exact-head GitHub runs were triggered and initially observed in progress:

- CI: https://github.com/IamAssiaAjdaai/lubeck-ai-guide/actions/runs/39953609359
- Database restore drill: https://github.com/IamAssiaAjdaai/lubeck-ai-guide/actions/runs/39953609401
- Validate Cloudflare vinext build: https://github.com/IamAssiaAjdaai/lubeck-ai-guide/actions/runs/39953609686

Current status snapshot is in CI-STATUS.json; in-progress is not PASS. Prior local evidence:1627 unit passes/238 skipped,117 DB passes,271 demo checks,25 closed-auth checks,22 post-commit focused passes;257 full authenticated browser checks reused. No redundant local test rerun was needed for unchanged verified commits.

Known merge/release blockers remain: host GenericCityContent/GenericPlaceContent Next page exports, offline Google Fonts limitation, canonical Marketing CI adaptation, exact-SHA required CI, owner visual/manual acceptance and legal/name/operations/human-quality/provider gates. No independent Marketing SaaS workflow was copied from the legacy stack; do not interpret host CI as complete Marketing acceptance. External paid pilot and live providers remain NO-GO.

This handoff is local-only and deliberately uncommitted to preserve the exact authorized head. PUSH + one Draft PR completed; MERGE / DEPLOY remain unauthorized.

### Latest observed CI detail

Database Restore Drill PASS; Cloudflare validation PASS; general CI database-integration job PASS. General CI mobile FAIL at Expo Doctor (20/21 checks): seven installed Expo patch versions are one patch below the current expected versions. Mobile package/lock files are byte-identical to the develop base; no repair was attempted outside this scope. General CI build was still running its tests at the latest observation. The workflow is not green, regardless of its remaining in-progress job. Exact expected/found versions are in CI-STATUS.json. A separate mobile dependency review and the documented host/Marketing CI integration gates remain required before any merge consideration.
