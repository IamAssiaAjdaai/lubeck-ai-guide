# Local Creative retention, erasure and cost policy v1

These are testable **synthetic local QA policies**, not statutory retention advice or GDPR certification. Legal basis, customer contractual retention, rights/consent for provider transfer, backups and production operations still need owner/legal review.

## Owner erasure

`POST /api/projects/:id/creative/erasure` requires the existing verified session, exact Origin, project authorization, **owner** role, exact Creative revision, an idempotency key and explicit `CREATIVE_QA_LOESCHEN` confirmation. Editors/viewers cannot erase. Another tenant receives 404. No client actor/tenant claim grants access.

One transaction removes **all Creative historical versions**, including Brand Kit revisions, deleted asset references, review actors and export-operation snapshots. Current state becomes a neutral, non-personal tombstone with empty kit/media/jobs. Source/output keys remain only in its durable private delete queue until successful unlink/ENOENT acknowledgement. Cost rows are explicitly marked `metadata_erased_at`, preserving necessary budget/idempotency evidence without retaining prompts, image briefs, facts or review identity. Erasure never refunds an attempt or silently zeroes a charge.

Files are inaccessible immediately. Failed unlink or a lost acknowledgement remains retryable. Recovery can finish cleanup and mark completion without requiring the private original owner command. Repeated no-op cleanup creates no version. A late worker cannot recreate erased state, attach a result or settle an unknown hold. A different request against an erased project conflicts; new Creative work requires a new QA project. This prevents silent resurrection.

The minimal erasure receipt stores project/tenant association, request digest, times, policy version and counts — no actor ID, asset names, source/output hashes, post text or business facts. Counts are cleared after 90 days. The minimal tombstone/request digest remains until parent-project erasure to prevent resurrection and preserve idempotency/cost association. These identifiers are linkable, **not anonymized data**.

This operation intentionally leaves the existing v1 Brand Context, Marketing Pack versions, auth/membership and independent v2/Human Review research unchanged. It is **Creative erasure**, not a complete account/right-to-erasure implementation. Downloaded files, clipboard copies, private preservation archives and screenshots cannot be recalled. The UI warns the owner; there are no server-stored export copies beyond the erased historical operation snapshots. Existing QA evidence, especially Human Review/coordinator materials, is outside cleanup scope and remains preserved.

## Rolling retention and recovery

Explicit local `sweep` performs interruption recovery, 24h output expiry/file retries, **owner-scoped** metadata retention and locked orphan reconciliation. Run it daily while local QA is active; no scheduler/deployment was enabled.

- Generated output becomes unusable exactly 24h after admission, before cleanup. Old orphan/pending files have at least 24h grace and reference protection across all tenants under the existing global storage lock.
- Historical Creative versions older than 30 days are deleted; the current active version is retained. Deleted source metadata with a recorded deletion time is removed after 30 days and successful file cleanup. Corresponding current Kit references are pruned, incrementing Kit revision. Legacy tombstones lacking a deletion timestamp require explicit owner erasure rather than guessing a deletion date.
- Terminal jobs whose output expired more than 30 days ago are removed once no physical output key remains. Their charge rows retain the explicit metadata-erasure marker. Unknown costs remain reserved/active even after job metadata disappears.
- Settled, inactive, metadata-erased charges older than 90 days and outside the current quota month may be removed. **Uncertain or active charges are never automatically purged.** Current-month attempts/budget cannot be reset by deleting Creative metadata or creating another project in the same organization.
- Content-free retention event counts expire after 90 days. Active source ownership/approval/current Kit evidence remains until source deletion/explicit erasure because it is still needed to authorize use. Original snapshots are not silently edited; retention deletes expired records under this explicit policy.

Six local SaaS migrations are verified. `0005_creative_privacy.sql` only adds the metadata-erasure marker and minimal receipt/event tables. Earlier migrations and v1/v2 contracts are unchanged. Verification explicitly checks erased-state emptiness, receipt/tenant association and absence of historic Creative versions. Minimal charge evidence can survive a removed job only with its explicit metadata-erasure marker.

## Cost and abuse controls

Reuse `mkt_creative_charges`, existing org locking, idempotency and image/video separation. Image QA stays at **10 attempts/org/month, 2 concurrent/org, €0.10 simulated reservation, €1 org envelope**. These numbers are not vendor prices. The actual local server adds **100 image attempts/month globally, 8 concurrent globally, €10 global simulated envelope**, configurable within finite validated ceilings. Admission is serialized across tenants with a PostgreSQL advisory lock. Unknown balances carry across months. Video's existing separate mock limits remain unchanged, and there is no public video submit control.

The service library also has finite defensive ceilings when called outside the explicit server configuration (10,000 attempts, 500 concurrent, €1,000 simulated envelope); tests can inject tighter limits. Never use those library ceilings as approved provider budgets. `MARKETING_IMAGE_GLOBAL_ATTEMPTS`, `MARKETING_IMAGE_GLOBAL_CONCURRENT`, `MARKETING_IMAGE_GLOBAL_BUDGET_MICRO_EUR` are server-only knobs. The current app is a single local QA server; consistent multi-worker operational configuration remains a future deployment gate.

`MARKETING_CREATIVE_KILL_SWITCH` fails closed unless explicitly `false` in the local runner. It gates all tenants at admission, queued execution and publication of a finished mock. It cannot enable a real provider: there is no live transport or live factory branch. No key is read, provisioned or sent to a browser.

Execution makes one bounded attempt, with a 30s maximum timeout. Abort prevents late ingestion; it is not a zero-charge receipt. HTTP errors, unknown charges, invalid pixels and ambiguous timeouts fail closed, retain capacity/reservation and have **no automatic retry**. Duplicate keys return the original result/failure instead of resubmitting. Only the trusted procedural/authored fixture path can confirm mock zero cost. A future real reconciliation needs authenticated vendor evidence and conservative currency/overrun treatment; it is not implemented or simulated as real billing here.

## Proposed live experiment — requires separate explicit approval

Current authorization: **zero requests, €0 spend**. After owner/human/security acceptance, propose at most three sequential synthetic requests, concurrency one, no retries or public access, one low-quality image/request, no genuine staff/premises/photos. Start with text-only generation; consider a synthetic reference edit only after the first result and receipt are reviewed. Stop on the first ambiguous charge, timeout, unsafe result or missing receipt.

Proposed total risk envelope: **€3**, not a price estimate or authorization. Before any activation, verify exact account/model availability and current input/output pricing, currency margin and worst-case request cost. The Images request does not carry an enforceable euro cap; byte/size limits and local reservations alone do not guarantee vendor spend. If a defensible worst-case or independently verified provider hard bound cannot fit the envelope, remain NO-GO. A separately reviewed live HTTP transport, credential decision, private storage/data policy, provider safety handling and trusted receipts are still required. Do not add them in this sprint.
