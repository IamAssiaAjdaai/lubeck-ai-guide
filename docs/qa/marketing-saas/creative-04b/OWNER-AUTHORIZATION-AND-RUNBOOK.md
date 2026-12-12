# Redacted authorization checklist and one-request runbook

**All boxes are unconfirmed. This document does not authorize a call. Current recommendation: NO-GO.** No checkbox, file field or prior visual approval establishes the missing provider liability bound.

## Owner checklist — complete privately before requesting execution

- [ ] Approve exactly one synthetic image for **Beispielklar Büroservice (fiktiv)**, the two proposed facts, saved German post and abstract Green B illustration brief. Record name/approval time privately; do not invent confirmations.
- [ ] Approve the exact request-body SHA-256 **`6e7e7574f3b936985520b781f17998765bdaad5076f88c804da7b80f2fca8d87`**, model snapshot, 1024-square/low/PNG/opaque settings, zero references, no stream/partials/retry. Reapproval is required for changed content or settings.
- [ ] Supply an enforceable **€0.10 all-in maximum liability** for this exact request and failure states. Include provider evidence digest, maximum overshoot treatment and bounded FX/fees/taxes. A monthly project hard limit, rate limit, prepaid balance or calculator is insufficient by itself. **BLOCKED today.**
- [ ] Confirm a dedicated, otherwise unused **OpenAI API project**, e.g. `[DEDICATED_API_PROJECT_ID_REDACTED]`, distinct from all production/shared projects. Confirm actual model availability and any organization verification. Do not infer eligibility from documentation.
- [ ] Separately authorize a project-scoped server credential if one is needed; this task neither checks nor creates/activates one. Record only redacted project/key metadata, never the value. Restrict endpoint/model permissions to the necessary generation operation; deny unrelated access. The current transport relies on the credential's project scope and does not dynamically verify its project by calling management APIs.
- [ ] Verify actual provider project/organization spend settings and applicable minimum/currency, enabling hard enforcement only in the separately authorized dedicated scope. Capture redacted evidence of the limit and enforcement setting. Do not change shared organization limits or increase the budget to meet a platform minimum. Enforcement propagation remains a residual gap unless covered by the liability evidence.
- [ ] Confirm no automated top-up, other caller, shared credential, worker, retry scheduler or ongoing project traffic can consume the allowance. New funding/minimum prepaid purchases require separate approval and are not part of the €0.10 usage experiment.
- [ ] Prepare a fresh local `marketing_creative_04b_live_qa` PostgreSQL database and private local storage, six existing SaaS migrations, one synthetic verified owner and one synthetic project/Pack. Confirm **zero image charge rows**, exactly one intended account and no other tenant/customer. Do not reuse historical evidence databases. No remote storage, production DB, public interface or tunnel.
- [ ] Confirm the facts in the actual application; save/review Pack version 1 and its first post; select `leistung_erklaeren`, `abstrakt`, 1:1, no references, PNG. Capture the actual context revision, Pack version and **reviewed brief hash** from the authenticated preview. Placeholder fixture UUIDs are not real project bindings. The resulting prepared wire body must match the approved request SHA above.
- [ ] Record an ISO expiry at most one hour after server startup, one fixed UUID idempotency key and the exact task-owned API process PID. Do not run competing browser generation actions while the one-request runner is used.
- [ ] Name the operator responsible for stopping the server, preserving unknown-cost holds, inspecting authoritative billing and retaining/erasing the synthetic output. Human image-and-post review and exact-output approval remain mandatory before manual attach/export.
- [ ] Obtain **separate explicit owner authorization to execute**, identifying this request digest, one request, €0.10 guaranteed maximum, dedicated project, expiry and all remaining conditions. Commit/push, credential provisioning, live execution and release are distinct permissions.

Suggested future authorization wording, only after every gate is actually met:

> I authorize one image request with request SHA `[APPROVED_REQUEST_SHA256]`, model `gpt-image-2.5-flare-2026-09-08`, 1024×1024/low/PNG, no references/streaming/retries, from `[DEDICATED_PROJECT_REDACTED]` and the bound synthetic Pack/brief, before `[EXPIRY]`, with enforceable total liability no greater than €0.10 under `[REVIEWED_BOUND_EVIDENCE_DIGEST]`. Stop on any ambiguous result or charge. This authorizes no second attempt or release.

This is a template, **not** an owner statement or approval received.

## Safe now: network-free checks only

From `/Users/assia/.codex/worktrees/marketing-creative-01/lubeck-ai-guide`:

```sh
node --conditions=react-server --import tsx docs/qa/marketing-saas/creative-04b/reproduce-request.mts
node scripts/marketing-image-live-experiment.mjs preflight \
  docs/qa/marketing-saas/creative-04/live-experiment.proposed.json
```

The second command must exit **2 / BLOCKED** today. It reads no credential/session or network. It does not execute a generation. Do not edit the historical Creative-04 proposal to fake a passed gate.

## Future-only execution procedure — not run in 04B

1. Resolve the liability blocker and obtain the separate authorization. Preserve current work again. Prepare the fresh single-owner QA database/API project described above only under the appropriate separate permissions. Reuse the existing local onboarding/Pack flow, migration, private media and auth contracts; no platform rebuild is needed.
2. Copy `docs/qa/marketing-saas/creative-04/live-experiment.proposed.json` to private mode-0600 `/private/tmp/creative-04b-authorized.json`. Fill actual project/generation IDs, version, reviewed brief hash, fixed idempotency key, expiry, model-access evidence, provider bound evidence and real owner approval. Do not add a key or cookie. Do not mark price-bound evidence verified merely because a project hard limit is enabled.
3. Stop only the task-owned mock API. Keep UI/API loopback-only at 3168/3169 and prevent competing users. Start the existing API entry point with the dedicated local DB, local Origin, demo mode and Creative QA enabled. The normal offline runner forces real flags false, so it must **not** be treated as a live launcher. A separately authorized operator must intentionally start `node --conditions=react-server --import tsx apps/marketing-saas-api/src/server.ts` with private server configuration and the approved credential. No credentials go in CLI arguments or output.
4. The future-only server flags are `MARKETING_REAL_IMAGE_TRANSPORT_ENABLED=true`, `MARKETING_REAL_IMAGE_SPEND_APPROVED=true`, `MARKETING_REAL_IMAGE_PRICE_BOUND_VERIFIED=true`, `MARKETING_REAL_IMAGE_AUTHORIZED_UNTIL=[APPROVED_ISO_EXPIRY]`, and `MARKETING_CREATIVE_KILL_SWITCH=false`. Leave all public signup, email, billing, publishing and video settings closed. Server real-mode policy independently forces one global attempt, one active job and 100,000 micro-EUR reservation. These flags assert approval; they do not create a provider liability guarantee.
5. Verify private local auth-state mode 0600 and only the intended synthetic account. Preflight the private manifest. **Only following separate explicit authorization**, the existing runner command would be:

   ```sh
   node scripts/marketing-image-live-experiment.mjs preflight /private/tmp/creative-04b-authorized.json
   node scripts/marketing-image-live-experiment.mjs run \
     /private/tmp/creative-04b-authorized.json /private/tmp/creative-04b-live-auth.json
   ```

   It uses the existing localhost API: capabilities → exact brief comparison → idempotent admission → one process request. It never approves, attaches, exports, retries, directly calls the provider or clears costs. Never execute both the runner and the UI generation button.
6. Whether success or failure, allow **no further attempt**, alternate key/model or enlarged budget. Record only redacted job/request evidence and actual provider billing. The provider raw-image hash, final output hash, fact/Brand Kit revisions and exact saved post remain bound. A timeout, invalid payload, rejected PNG or cancelled request may still incur charges.
7. For a returned usable image, the owner reviews the actual image and post, rejects invented real-world evidence and then approves the exact output version before any manual attach/export. No approval is automated and no synthetic test fixture is represented as AI output.

## Stop and rollback

- Stop on ceiling uncertainty, safety concern, unexpected model/options/project, API rejection, ambiguous charge, timeout, malformed image, missing output or an attempted second request. Do not switch idempotency keys or regenerate.
- Terminate only the recorded experiment API PID. Stopping the client/server or aborting HTTP **does not prove vendor cancellation or refund**. Restore real flags false/kill switch true and the unchanged offline-guarded local runner; remove the experiment-only credential from that process environment.
- If processing was interrupted, retain its reservation and run the existing explicit local recovery after its 15-minute threshold. Do not manually zero the ledger, reset the database or delete evidence to regain quota. Unknown holds stay active across month boundaries and local erasure.
- Retain exact output/version evidence privately for review; use existing owner erasure, failed-delete retry and retention workflows for local cleanup when approved. Erasure cannot recall downloaded exports or provider copies. Real-provider retention conditions must be reviewed separately before any personal/customer data.
- Inspect final invoice/receipt manually, compare actual all-in liability with the approved cap, and keep the hold until authoritative reconciliation is separately reviewed. Do not infer a zero charge from an error or missing usage fields.
- A successful single experiment permits no second request, public pilot, deployment, paid billing, automatic publication, Seedance call, commit or push.
