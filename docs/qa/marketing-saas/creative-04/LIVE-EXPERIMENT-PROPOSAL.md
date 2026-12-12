# One-request owner authorization proposal — currently BLOCKED

This is an executable acceptance procedure, **not authorization to execute it**. Authorized spend now: **€0.00 / zero external requests**. Proposed future maximum: **€0.10 total**, inclusive of currency conversion, fees and taxes; **one** external generation, concurrency **one**, retries **zero**, authorization lifetime **at most one hour**. That proposed maximum is not established as enforceable today. If its upper bound cannot be proved, do not run and do not expand the budget implicitly.

## Frozen experiment

- Model `gpt-image-2.5-flare-2026-09-08`; `n=1`, `quality=low`, `size=1024x1024`, PNG, opaque, moderation auto, stream false.
- A fresh isolated localhost `marketing_creative_04_live_qa` database with the six existing SaaS migrations, synthetic owner, confirmed synthetic office-cleaning facts and an existing mock-generated v1 Pack. No prior image charges in this dedicated database. Do not use production or a previous evidence database.
- Post 1, objective `leistung_erklaeren`, style `abstrakt`, ratio 1:1, no photo references and no editing. Green B Brand Kit; any logo must be a synthetic owner-approved local asset. Request prompt bounded to 8,192 UTF-8 bytes. The owner inspects the actual brief and approves its exact hash and Pack version first.
- Server reserves **100,000 micro-EUR (€0.10)** atomically. In real-transport mode server-wide admission is forcibly **1 monthly attempt / 1 active job / €0.10 reserved budget**, regardless of looser mock configuration. An unresolved hold persists across months and erasure; it blocks further work. A local cap is **not** a provider hard cap.
- HTTP timeout 30 seconds, no redirect, no retry, no automatic resubmission. Successful response still has unconfirmed billing: reservation and concurrency remain held. Cancellation/timeout cannot guarantee the vendor stopped or refunded work.
- Ingestion requires bounded JSON/base64, one actual PNG, exact requested dimensions, ≤3 MiB source bytes, inert decoded pixels, private storage, separate raw-provider/source/composited-output hashes, pinned model provenance and synthetic labeling. A rejected image may still have cost money.

## Required evidence and manual actions before approval

1. Owner approves this exact request, data disclosure, private local retention and **€0.10 ceiling**, separately from visual approval or prior sprint authorization.
2. Establish actual account/model eligibility without treating public documentation as account access. Credential setup, if needed, needs separate explicit authorization; none happened in this sprint.
3. Supply reviewed enforceable provider maximum-charge evidence, its SHA-256, bound in micro-EUR including currency/fees/taxes, and its operational enforcement. A token estimate, dashboard alert, response-size limit or invented receipt is insufficient. **This evidence is currently missing.**
4. Record human brief approval, synthetic project/generation IDs, immutable Pack version, fixed idempotency key and an ISO expiry within one hour in a **private copy** of `live-experiment.proposed.json`. Set `status=AUTHORIZED` only after actual approval. Do not put credentials, cookies or confidential reviewer materials in that file.
5. Complete offline source review and owner visual acceptance; confirm the dedicated DB starts with zero image attempts, storage is private, email remains a file sink and public access is closed. Keep automatic receipt settlement disabled; appoint an operator to inspect billing separately. Do not clear a hold as zero without authoritative evidence.

## Commands: preflight is safe now; run is conditional future work

From the Creative worktree:

```sh
node scripts/marketing-image-live-experiment.mjs preflight \
  docs/qa/marketing-saas/creative-04/live-experiment.proposed.json
```

Actual result is **exit 2 / BLOCKED**. See `live-experiment-preflight.json`. Preflight reads no key, cookie or network. The runner's successful execution path is tested only against intercepted localhost responses.

After all evidence and separate authorization exist, the operator creates the fresh synthetic DB, runs the unchanged migrations and creates the synthetic Pack through the normal local mock journey. Stop the mock API process, retaining its exact task-owned PID. Start the same API entry point on loopback with the dedicated database, existing local authentication secret/origin, demo mode and Creative QA enabled. Its **future-only** transport settings must be:

```text
MARKETING_REAL_IMAGE_TRANSPORT_ENABLED=true
MARKETING_REAL_IMAGE_SPEND_APPROVED=true
MARKETING_REAL_IMAGE_PRICE_BOUND_VERIFIED=true
MARKETING_REAL_IMAGE_AUTHORIZED_UNTIL=<approved ISO deadline within one hour>
MARKETING_CREATIVE_KILL_SWITCH=false
```

The server's lazy credential resolver is `MARKETING_IMAGE_OPENAI_API_KEY`; it must be supplied privately to the server process only after credential authorization. Never use `NEXT_PUBLIC_`, CLI arguments, browser storage or committed environment files. The normal `marketing-creative-local.mjs` runner intentionally forces real gates off and blocks external networking; it **cannot** start this experiment. A future operator must explicitly start `node --conditions=react-server --import tsx apps/marketing-saas-api/src/server.ts` with the reviewed settings. This command was **not** executed in live mode.

Preflight the private authorized manifest. Use a mode-0600 synthetic local Playwright session file outside the repo; then the proposed single execution is:

```sh
node scripts/marketing-image-live-experiment.mjs preflight /private/tmp/creative-04-authorized.json
node scripts/marketing-image-live-experiment.mjs run \
  /private/tmp/creative-04-authorized.json /private/tmp/creative-04-live-auth.json
```

The runner calls only the existing localhost API: capabilities → exact brief revalidation → idempotent job admission → one process request. It never calls the provider directly, approves, attaches, exports or retries. It refuses mismatched provider, stale brief, missing authorization/bound, expired window or non-private auth file. Its test authorization/billing evidence is explicitly authored and is not approval to execute the real command.

## Stop, rollback and acceptance

- Stop immediately on a rejected/malformed result, timeout, lost connection, ambiguous charge, safety concern, unexpected model, second dispatch attempt or ceiling uncertainty. Never repeat the command with another idempotency key.
- Terminate only the recorded experiment API PID; restart with all real flags false and kill switch true, restore the normal offline-guarded mock runner. Remove the experiment-only secret from that process environment. Do not reset branches or alter shared worktrees.
- Closing the connection or killing the server does not recall vendor work. Run local interrupted-job recovery; preserve the charge hold. Existing owner erasure/retention cleanup removes local Creative files and metadata idempotently; it cannot recall downloads or provider copies.
- Owner reviews the exact resulting image **and** saved post, verifies no invented documentary evidence and approves the output hash before manual attach/export. Store the real output separately from authored test fixtures. Record actual latency, request count and authoritative invoice/receipt outside public bundles. Verify actual charge against the approved ceiling; no silent zero settlement or automatic top-up.
- Success of this one experiment authorizes no additional request, release, external pilot, billing, deployment or Seedance integration. Current recommendation: **BLOCKED / DO NOT RUN**, chiefly because an enforceable vendor spending bound and explicit owner authorization are absent.
