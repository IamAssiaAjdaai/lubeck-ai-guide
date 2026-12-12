# MKT-CREATIVE-04C — executable preservation and integration plan

23 October 2026 · **No staging, commit, push, merge, deployment, provider activation or product changes performed.** Scope is this preservation request and the 04B preservation plan, not another transport/preflight sprint. The prior NO-GO decision remains unchanged.

## Reconcile before publishing

**454/454** original files match the 04B baseline. The current pre-04C dirty set is **471**: those 454 plus **17 additive 04B artifacts**. A fresh private mode-0600 backup and exact file hashes preserve the whole set. [INVENTORY.json](INVENTORY.json) classifies each path; [PRESERVATION.json](PRESERVATION.json) records final verification. The independent Human Acceptance worktree remains untouched: **117/117 protected files match**, and its **115 currently Git-visible dirty files** have an additional private before/after hash check. These are different inventories, not evidence of missing tests/files. Coordinator materials and individual Human Review hashes remain private.

Current branch `codex/mkt-creative-01-foundation`, HEAD `4810ce7986bed93dc8b37ce83c299cb66650db2f`. Read-only GitHub verification confirms [PR #420](https://github.com/IamAssiaAjdaai/lubeck-ai-guide/pull/420) is open, Draft, unmerged and has that exact head. Its head branch is **`codex/mkt-ai-02-offline-v2`**, the correct future stacked-PR base; do not target #420's own base branch, `develop` or `main`.

## Publication split and findings

| Bucket | Existing files | Treatment |
| --- | ---: | --- |
| Application/runtime, isolated migrations, dependencies | 25 | C1 allowlist; coupled implementation kept together |
| Tests + two essential offline harness files | 15 | C2 allowlist; add one unchanged safe disabled-proposal fixture from evidence |
| Historical browser/reconciliation/local helpers | 15 | Local hold; do not publish as-is |
| Historical/raw QA artifacts | 416 | One safe disabled fixture joins C2; other 415 held; only a curated derivative bundle joins C3 |
| Private Human Acceptance files | Separate worktree | Never stage from this worktree or copy into bundles |

Redacted scan found **17 embedded database-password occurrences** and **1,426 operator-home-path occurrences** across source/raw evidence. The five affected helper files are the local demo launcher and four reconciliation scripts. This includes a usable localhost QA credential, not a claimed live-provider leak. Match values are never printed or copied to the public bundle. No API-key/private-key signature was found by the targeted scan; this is not proof against every possible secret format.

**No flagged file is in C1/C2/C3.** The 15 helper files and 415 raw artifacts are excluded regardless of whether each individual file is confidential. Four selected synthetic screenshots were visually reviewed; remaining binary artifacts are held by default. Unit-only authored fixture strings are not real provider/session credentials. No coordinator key, real reviewer identity, personal customer record or private Human Review file is in the proposed commit manifests. Final owner inspection of the exact staged diff remains required; regex alone is not a confidentiality guarantee.

The prior 04B suggestion to stage its whole directory is **superseded** by these narrower manifests. Preserve its historical text unchanged; do not follow whole-directory staging instructions. Raw logs, snapshots, exports, local backups, auth state and mail sinks remain local. [SCAN-REDACTED.json](SCAN-REDACTED.json) contains only rule/path/line metadata, not matched values.

## Exact logical commits and dependencies

1. **C1 — `feat(marketing): preserve default-off Creative foundation`**, **25 files** from `commit-lists/C1-application.paths`: complete current runtime/UI, two additive local-only migrations, migration verifier, private storage, integrity/retention/review/cost gates, disabled transport and matching dependency/ignore changes. Keep intertwined final service/config/contracts together; do not reconstruct speculative historical versions or partial-stage their imports. No CITYWALK source is included; root dependency changes are explicitly listed for owner review.
2. **C2 — `test(marketing): preserve offline Creative acceptance contracts`**, **16 files** from `commit-lists/C2-offline-tests.paths`: 13 test/config files, required offline guard and existing experiment-runner module, plus its default **disabled/unapproved** proposal JSON. Depends on C1. This makes the existing test imports and network-free default preflight fixture resolvable without publishing raw reports. No run mode or live approval is authorized.
3. **C3 — `docs(marketing): add public-safe Creative review bundle`**, **7 files**, only `commit-lists/C3-public-evidence.paths`. Depends on C1/C2. A curated README, aggregate historical test results, four byte-identical synthetic screenshots and evidence hashes replace wholesale raw-log publication. No new test run, human score or owner approval is claimed.

Exact per-file SHA-256s: [COMMIT-MANIFEST.json](COMMIT-MANIFEST.json). The **48 eligible files** are disjoint. The full 04C local inventory/audit directory is **not** a public staging allowlist; only its `public/` subdirectory is C3.

Optional later helper commit is **BLOCKED**, not part of C1–C3: remove the embedded local credential in favor of required environment configuration, make operator/Human-worktree paths explicit inputs, normalize generated public paths, and route outputs to a fresh scratch/evidence directory so historical files cannot be overwritten. Review each of the 15 exact held paths and any raw-report dependency before approving a portable harness. No originals were edited to perform this sanitization.

## Commands and owner permissions

Safe **now**, read-only, from the Creative worktree:

```sh
python3 docs/qa/marketing-saas/creative-04c/verify-plan.py
git diff --check
```

No `git add`, commit, cleanup, index reset or worktree pruning is performed by the verifier. It stops on a changed pre-existing file, changed candidate hash, different HEAD/branch or unexpected staged work.

**Only after explicit owner authorization of local C1–C3 commits**, stage each exact allowlist, inspect it, run the appropriate checks, verify its staged blobs, then commit. Example for C1, not executed here:

```sh
git add --pathspec-from-file=docs/qa/marketing-saas/creative-04c/commit-lists/C1-application.paths
git diff --cached --check
git diff --cached --stat
python3 docs/qa/marketing-saas/creative-04c/verify-plan.py --staged-set C1
# Owner-reviewed staged diff + applicable validation must pass before git commit.
```

Repeat only with the C2/C3 allowlists in order. `--staged-set` also verifies previous committed dependency bytes. Never use `git add .`, directory-wide staging, a stash/reset or discarding local files to manufacture a clean tree. Stop if any reviewed hash changed; never automatically unstage another person's work.

Requested local permission should explicitly authorize **staging and committing C1–C3 on the existing branch, exactly as hashed, with no push**. Mechanical helper redaction is a different permission and is not implied.

Before a **future push**, separately authorize the repository/remote and head branch, Draft PR creation/update with base `codex/mkt-ai-02-offline-v2`, and CI side effects. Reverify #420's head; stop on movement instead of silently rebasing. Confirm external auto-deploy hooks/integrations are disabled or safely excluded: **Draft status does not prevent automatic deployment**. No new CI, preview, public access or merge is authorized here.

Clean committed-checkout unit/DB/security/type/lint/build and responsive acceptance must precede integration approval. Such new commit boundaries have not been created or tested independently yet. Existing 04 verification remains historical evidence; do not claim new CI for uncommitted work. Local commits, remote publication, merge/release and real generation are four distinct decisions.

## Next product-building milestone

**Propose MKT-STUDIO-01 — Per-post review and one manual campaign export, offline.** Text and mock images already share the Marketing Pack page; do not rebuild Brand Kit, Media Library, authentication, facts, editor or history.

- Make each saved post's current approved image attachment visible beside its text and review state, using existing identifiers, hashes and APIs.
- Add one additive, manually initiated campaign bundle/manifest for the exact saved Pack version: its three text posts plus only current, reviewed image attachments. Preserve separate v1 exports. Exclude stale, expired, deleted, cross-tenant or unreviewed media and unnecessary actor/context metadata.
- Treat video honestly as **unavailable**. Reuse the internal mock job/status/cost contract for future integration planning; add no working generation button, playable output or automatic job execution. The milestone does not promise a functional video product.
- Verify changing a post/fact/Brand Kit/source invalidates the relevant image approval and combined export; test tenant boundaries, failed cleanup/unknown holds, current version history and all four responsive widths.

Keep Green B, existing v1 behavior and quotas intact; keep v2 research/Human Acceptance separate. No new AI engine, generic orchestration platform, schema replacement, live provider, public pilot, billing or publishing integration is needed for this milestone. It requires a separate implementation request after preservation review.
