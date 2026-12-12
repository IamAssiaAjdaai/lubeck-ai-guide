# Preservation and separate commit plan

Preflight date: **23 October 2026, Europe/Berlin**. Official-source/FX review spans the previous evening; the verified ECB reference is dated 22 October. No new application source is changed in 04B.

## Exact baseline

- Worktree `/Users/assia/.codex/worktrees/marketing-creative-01/lubeck-ai-guide`.
- Branch `codex/mkt-creative-01-foundation`; exact HEAD `4810ce7986bed93dc8b37ce83c299cb66650db2f`.
- **454 pre-existing Git-visible uncommitted files** snapshotted before adding 04B artifacts. [BASELINE-SHA256.json](BASELINE-SHA256.json) gives every relative path and byte hash. [PRESERVATION-EVIDENCE.json](PRESERVATION-EVIDENCE.json) verifies all remain byte-identical, including every Creative-01/01A/02/03/04 report, screenshot, source and existing test result.
- Private full backup: `/private/tmp/mkt-creative-04b-before.tar.gz`, mode 0600. Private baseline manifest/status snapshot also remains outside the repo. Do not attach this backup to a public PR; it is a recovery aid for the owner, not a distribution bundle.
- **117 protected Human Review files** are checked against the existing private hash manifest at `/private/tmp/mkt-creative-01-protected-acceptance.json` in the independent `marketing-product-acceptance` worktree. Exact individual hashes remain private; only aggregate verification and manifest digest are reported publicly. No coordinator keys, scorecards or independent results were copied into this directory.
- Ignored credentials, `.qa-mail`, sessions, DB runtime files and dependency/build caches are not read, copied into deliverables or reset. No other worktree is modified. No stash/reset/checkout/clean/rebase or destructive Git operation is used.

## Proposed publishing sequence — requires separate owner authorization

1. Review and approve the **existing cumulative Creative-01 through Creative-04 baseline** first. It is still uncommitted over PR #420's HEAD; a docs-only 04B commit would not publish the underlying transport. Inspect each source/dependency/migration hunk relative to HEAD and the existing sprint patches. Classify unrelated user changes explicitly; do not assume every dirty hunk belongs to this task.
2. Prepare an exact owner-approved staging allowlist for the baseline. Use explicit paths or reviewed hunks, never `git add .`, automatic staging of all 454 files or a cleanup/reset to make the tree appear clean. Keep private backups, credentials, auth/mail artifacts, coordinator keys and independent human results out of staging. Preserve excluded local changes in place.
3. After separate commit authorization, commit the approved coherent baseline first; keep its dependency/QA stack reviewable. Inspect staged diff and secrets boundaries before committing. No push or PR is implied by commit permission. Stop if file hashes/hunks differ from the reviewed set.
4. Then, under separate approval, commit the **04B QA-only directory** from [CHANGED-FILES.txt](CHANGED-FILES.txt), with exact file hashes from [ARTIFACT-SHA256.json](ARTIFACT-SHA256.json). This contains a proposed request, sourced calculation, blank owner checklist, runbook, preservation evidence and offline test evidence. No live approvals, keys, cookie files or real-provider outputs belong in that commit.
5. Push/open or update a Draft PR only after explicit owner authorization of those actions and the correct stack/base. Do not merge or deploy. A live-test authorization is separately scoped and does not authorize Git publication; Git publication does not authorize generation or spend.

This is a plan, not a staged commit. Existing staged/uncommitted state is recorded in preservation evidence and remains unchanged apart from the new 04B directory. Fresh owner review is required if another process changes any reviewed file before staging.
