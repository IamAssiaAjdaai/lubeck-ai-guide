# MKT-CREATIVE-01 — Local Creative Foundation

Status: implemented for isolated local QA; **NO-GO for live providers, public access or release**.
Base: Draft #420, `4810ce7986bed93dc8b37ce83c299cb66650db2f`.
Branch: `codex/mkt-creative-01-foundation`. Work remains uncommitted.

## Audit and reuse

| Existing boundary | Creative extension |
| --- | --- |
| Better Auth verified sessions and mutation Origin checks | Reused unchanged; no client-supplied actor, organization or role |
| ProjectStore membership authorization, owner/editor/viewer roles | Reused on every media, kit, job and export operation; write lock before mutations |
| Immutable confirmed Brand Context revisions | Read-only projection in the kit; image brief facts are the selected post's confirmed references, never facts inferred from editable prose |
| Existing Pack assembly, saved editor versions, history, manual text export | Kept intact; sidecar image approval/attachment binds to the exact saved output version and text hash |
| v1 quotas, cost records and v2 experimental claim ledger | Unchanged; separate creative charge rows partitioned by image/video |
| Green Direction B and existing product navigation | Existing components, colors and local fonts; new workspace panel, no landing/auth redesign |
| CITYWALK media infrastructure | Audited, intentionally not used for customer files: its staff/public delivery boundary is unsuitable for private SaaS media |

No CITYWALK route, schema, production DB/storage, source photo or real customer record is used. Mobile Core/iOS/Android and Admin Web: not applicable to this separate SaaS ticket. Public Web: existing green landing preserved. Customer SaaS Web: required, implemented locally. Native acceptance is not claimed.

## Persistence and API

Optional additive `0004_creative.sql` is applied only with `MARKETING_CREATIVE_QA_ENABLED=true` AND `MARKETING_DEMO_MODE=true`. The local configuration still rejects non-loopback databases, port 5432 and non-marketing DB names. Without the flag the original four migrations and frontend journey remain available; creative routes return 404 and the UI has no creative controls.

- `mkt_creative_projects`: project/org composite foreign key; current private sidecar state.
- `mkt_creative_versions`: append-only snapshots of kit, metadata, jobs, reviews and attachment state with trusted actor/action. No audit rewrite by service methods.
- `mkt_creative_charges`: organization-scoped idempotency, kind, UTC month, reservation, known/unknown cost and active capacity. No mutation of original Pack content or text usage tables.
- Transactions lock project then organization for atomic cross-project admission. Concurrent identical requests reserve once; different payloads with the same key conflict.

Authenticated routes beneath `/api/projects/:id/creative`:

| Route | Purpose |
| --- | --- |
| GET root | Kit, confirmed facts, assets, mock statuses, computed stale flags and image/video usage |
| POST `/kit` | Optimistic versioned kit update |
| POST `/assets` | Raw image upload, validated before private storage |
| GET `/assets/:id` | Authorized normalized PNG; never a public URL |
| POST `/assets/:id/metadata`, `/approve`, `/delete` | Version-bound source description, explicit rights/source acknowledgement, revoke/delete |
| POST `/jobs` | Strict image-only command; no model/provider/video selector |
| POST `/jobs/:id/process`, `/review`, `/attach`, `/cancel`, `/export` | Mock processing, exact-output approval, post attachment, cancellation and manual export |
| GET `/jobs/:id/output` | Private preview subject to current snapshot, content hash and expiry |

`GET /api/creative-capabilities` requires a verified session. It reports the server-controlled flag, `provider: mock` and `videoControl: false`. Video submission and provider-outcome/cost reconciliation have **no HTTP route**.

## Brand Kit and source media

Kit stores versioned colors, Manrope/Fraunces preference, visual style, approved logo and approved photo references. Business facts are displayed from the existing confirmed context, not duplicated into an editable facts system. Logo/photo ownership and provenance are user declarations, not independently verified truth or legal clearance.

Upload gate: PNG/JPEG/WebP only, magic bytes are checked before native parsing, MIME must match decoded format, <=3 MiB, 16–4096 pixels on each axis, <=16,777,216 input pixels, single frame/page. SVG, HTML, corrupt, spoofed, animated and oversized inputs are rejected. Sharp decodes/rotates/re-encodes PNG and strips EXIF/GPS metadata. Normalized private files are additionally capped at 8 MiB, so compressed input cannot bypass the stored-file/read bound. Original submitted bytes and client filenames are never served or used as paths.

Files live outside the repository/public/Vite root in an isolated DB-specific temporary directory. Directories use 0700 and files 0600, UUID keys and no-follow/exclusive file creation. There are no signed/public bucket URLs. The UI source-photo preview is separate from the synthetic result. Metadata edits increment revision and remove source approval. Delete revokes current access in a committed transaction, then unlinks the file; dependent reviews/exports fail closed.

50 current assets per project; 8 selected photos; 500 job records per project. These conservative QA bounds are not a production retention or commercial plan.

## Image workflow and factual controls

Saved post → visual objective/aspect → server-built brief → reserved image attempt → procedural mock background → deterministic logo/font/demo overlay → paired image/text review → sidecar attachment → manual PNG plus JSON version/provenance export.

The brief records confirmed post fact references, context revision/hash, Pack version/post/text hash, kit revision, asset revisions/hashes and explicit constraints. Manually edited post prose is labeled editorial, **never promoted to verified factual context**. It is still included for the human to review alongside the image.

The mock creates abstract geometric illustrations only, not business-specific photography. Source photos are referenced in the brief but not synthesized into fictional documentary scenes. Approved logos are composited from normalized source pixels; typography/overlays use the existing local font assets. A burned-in DEMO/SYNTHETISCH marker survives manual image export. It is never presented as evidence of real employees, products, premises or customer results.

Review binds a canonical hash of the complete brief and exact output pixel hash to actor/time. Attachment and export re-read current project/Pack/kit/source state. Any saved text, facts, kit, source metadata/approval or deletion change invalidates approval. Browser unsaved/historical text disables creative admission; the server independently enforces current saved versions. Repeated review/attachment cannot authorize another version. No automatic publishing exists.

The original Markdown/clipboard export remains unchanged. Creative export is an additional PNG + JSON pair, whose JSON includes the exact associated text and review binding. It does not silently change the v1 export contract or add images to old Pack DTOs. Reopening the same saved Pack retrieves sidecar creative history.

## Video port and mock lifecycle

Prepared `FutureSeedanceProvider` is an interface only: submit, poll, cancel and reconcile with an idempotency key, abort signal, cost ceiling and known/unknown charge receipts. Model/version, real pricing, provider cancellation guarantees and storage terms remain unverified and require separate integration approval.

Internal QA uses `enqueue(..., 'video', ...)`, `advanceVideo`, `read`, `cancel`, `expire`. It deliberately emits a **private mock manifest, not an encoded/playable video**. No working video-generation UI, real worker scheduler or vendor polling is enabled.

| Event | Result | Accounting/output |
| --- | --- | --- |
| Admit | queued | Durable attempt + reservation + capacity |
| Mock worker claim | processing | Reservation retained |
| Confirmed success | completed | Private manifest; known zero mock cost |
| Known mock error | failed | Attempt retained; known zero mock cost |
| Timeout/unknown outcome | failed or expired | Hold reservation AND capacity; do not retry |
| Cancel queued | cancelled | No provider work, known zero cost; attempt retained |
| Cancel processing | cancelled | Keep hold/capacity until trusted reconciliation; late output discarded |
| Expire output (24h) | expired | API denies immediately; explicit sweep removes bytes |
| Repeated request/tick | Existing job/no duplicate admission | Organization/kind idempotency, state checks and locks |

Unknown or cancelled work is never automatically treated as free. A trusted mock acknowledgement confirms zero cost; a future real adapter needs validated vendor receipts, reconciliation and overrun handling. Client APIs cannot supply charges or outcomes. Polling is status retrieval via the existing private read method; the test driver advances mock events explicitly. Proposed real polling: backoff 2/5/10/30s with jitter, provider-specific timeout, cancellation acknowledgement separate from charge finalization, no automatic resubmission. This scheduling is designed, not implemented.

## Separate quota and cost safeguards

All amounts below are **synthetic QA reservations**, not vendor pricing, billing or proof that a real vendor obeys a hard charge ceiling.

| Kind | Attempts / org / UTC month | Concurrent | Reserved / attempt | Monthly simulated budget |
| --- | --- | --- | --- | --- |
| Image | 10 | 2 | 100,000 micro-EUR (€0.10) | 1,000,000 (€1.00) |
| Video | 3 | 1 | 500,000 micro-EUR (€0.50) | 1,500,000 (€1.50) |

Completed/known failed mocks finalize actual cost to zero; attempts are not refunded. Unresolved reservations and their concurrency holds survive UTC month rollover. For unknown charges the committed lower bound is max(reservation, any recorded amount), never a smaller optimistic amount. Over-budget lower bounds block more work. Durable reservations survive a process crash; there is no automatic retry or free cancellation loop. v1 text quotas/accounting remain independent.

## Retention and operational limits

Output expiry is enforced on every access, independently of cleanup. Run `node scripts/marketing-creative-local.mjs sweep` explicitly to expire and unlink generated output. Source assets persist privately until explicit delete; QA test assets should be removed when the isolated environment is retired. Failed unlink/DB-commit orphan handling needs a production-grade reconciliation worker before real storage integration. Historical audit metadata is retained in this synthetic QA DB; production retention, erasure, backups and data-protection review remain separate release gates. No cleanup of unrelated worktrees/databases is performed.

## Proposed bounded real-provider experiment — separate owner approval required

1. First close Product Acceptance/Human Review gates from #420 and obtain explicit approval of model, synthetic inputs, retention and a monetary ceiling. No human scores/timings are invented here.
2. Re-verify the exact image model IDs and current prices/access in official documentation. IDs reserved in the interface: `gpt-image-2.5-flare`, `gpt-image-2.5-sunburst`, verified against the [official image guide](https://developers.openai.com/api/docs/guides/image-generation). There is no real adapter or credential setup in this change.
3. Proposed first image experiment: at most 3 synthetic requests total, one concurrent, no retries, no reference customer photos, operator kill switch, **proposed total ceiling €3 and <=€1 worst-case estimate/request**. These are approval proposals, not price estimates. If verified model/input/output pricing cannot fit a conservative worst-case reserve, do not run. Reconcile actual receipts before admitting another request; stop on unknown charge or safety failure.
4. Implement authenticated provider integration, decode/validate output, private production-ready storage, global as well as tenant caps, token/pixel/quality/duration bounds, abuse controls and independent security/E2E review. Test recovery, late outcomes, cancellation, cross-month holds and overruns before any live request.
5. Independently review generated image + text, unsupported visual claims, exact brand layers, natural German copy and workload. No auto publishing. Passing mock schema/security tests does not establish model quality or factual correctness.
6. Seedance remains separate and disabled. Do not expose a video button or run a live video job until provider terms, charge/cancellation behavior, private playable media storage, expiry, receipts and full E2E are verified and specifically approved. No video spend is authorized or estimated here.

GO: continued local mock QA and owner review. **NO-GO: real image/video calls, public pilot or commercial release.**
