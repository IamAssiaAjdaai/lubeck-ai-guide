# Counted text admission · 15 November 2026

This activation note supersedes the byte-based budget procedure in the earlier preflight. The local controller is implemented. Live execution remains paused. Dedicated-project access and invoice terms remain unverified. This step sent zero provider requests and incurred zero provider charges.

## What the controller enforces

- The controlled workspace accepts only `gpt-5.6-terra` and sends `service_tier: "default"` to the Responses API. The project ID is explicit. One campaign receives two count calls and at most two generation calls. Each phase owns a single-use request. Hosted tools, redirects, fallback and retries are disabled. Creative is off in this mode.
- The tenant, current facts, confirmed strategy, idempotency, one in-flight campaign, and application budget still gate admission. The controller commits a provisional hold before making a count call. Both count payloads include the exact messages and Structured Outputs schema used by their corresponding generation requests. A second transaction commits the calculated gross EUR bound and the counts before either generation request. Existing tables retain the configured-rate estimate or the hold for reconciliation.
- The controlled run has a hard application ceiling of **€0.75** and **three admitted campaign attempts** even across a month boundary in the same isolated database. Its default provisional holds are **€0.25 per campaign** and **€0.50 per user**. A duplicate idempotency key cannot issue another provider call. A count failure, unknown usage or an unexpected model, tier, input count or output limit retains a hold and blocks new admission pending reconciliation. Stop the process if that happens. Keep the same database and ledger for recovery.
- The budget arithmetic uses whole microeuros and rounds upward per phase. Standard Terra public prices are $2 input, $0.20 cached input and $12 output per million tokens. The calculation charges every input token at the worst published cache-write rate of $2.50. Requests over 272,000 input tokens use $5 input and $18 output under the same conservative assumption. Output limits are 3,000 and 1,800. The operator supplies a gross EUR-per-USD ceiling with conversion headroom and an applicable tax ceiling in basis points. For example, 1,000 exact input tokens, a 3,000 output limit, €1.10 per USD and 19% tax give a €0.050397 phase reservation at standard rates. These are example parameters. Apply the dedicated project's actual billing terms for execution. Compare settled estimates to the provider cost record after the run.

[Official Terra rates](https://developers.openai.com/api/docs/models/gpt-5.6-terra) · [Responses processing tier](https://developers.openai.com/api/reference/resources/responses/methods/create) · [Counting guide](https://developers.openai.com/api/docs/guides/token-counting) · [OpenAI per-run spending controller](https://developers.openai.com/cookbook/articles/per_run_spending_controller_responses_api)

## Authorization and execution

The existing six provider requests are reserved for generation. The complete run needs **six additional free count calls** to `POST /v1/responses/input_tokens` and, if access is verified via API, **one read-only metadata call** to `GET /v1/models/gpt-5.6-terra`. Total maximum is **13 provider calls**, of which up to six generate and incur model charges. Verifying access in the dedicated project's dashboard can replace the metadata call and reduces the API total to 12. A model metadata response reports access metadata only. It does not prove a successful Structured Outputs generation or invoice treatment. OpenAI publishes zero charge and no normal inference quota consumption for token counting.

[OpenAI counting charges](https://help.openai.com/en/articles/4936856-understanding-and-counting-tokens) · [Model metadata endpoint](https://developers.openai.com/api/reference/resources/models/methods/retrieve)

Use the existing loopback-only workflow in a fresh isolated test database once the dedicated project is selected and its credential is available through the secure server-side path. Preserve signup closure, verified synthetic users, and the documented synthetic fixtures. Recheck list pricing, the project's billing currency and tax treatment, standard rates and any contractual premiums. If the price ceiling cannot be verified, leave the price gate closed.

In addition to the existing closed live text flags and time window, the controlled provider requires:

| Setting | Meaning |
|---|---|
| `MARKETING_TEXT_OPENAI_PROJECT_ID` and `OPENAI_API_KEY` | Dedicated project and its server-only key. |
| `MARKETING_OPENAI_MODEL=gpt-5.6-terra` | Pinned model. |
| `MARKETING_LIVE_TEXT_COUNT_REQUESTS_APPROVED=true` | Enable the separately authorized count calls. |
| `MARKETING_LIVE_TEXT_PRICE_BOUND_VERIFIED=true` | Enable after verifying the pricing inputs and billing terms. |
| `MARKETING_TEXT_EUR_PER_USD_CEILING_PPM` | Gross conversion ceiling before tax, including FX/payment headroom. For example, 1,100,000 represents €1.10 per USD. |
| `MARKETING_TEXT_TAX_CEILING_BPS` | Applicable upper tax treatment. For example, 1,900 represents 19%. |
| `MARKETING_TEXT_GLOBAL_MICRO_EUR=750000` and `MARKETING_TEXT_GLOBAL_ATTEMPTS=3` | Maximum evaluation hold and attempts. Lower values are accepted. |
| `MARKETING_CREATIVE_QA_ENABLED=false` and `MARKETING_REAL_IMAGE_TRANSPORT_ENABLED=false` | Disable Creative and the live image boundary. |

The old arbitrary EUR model rate variables are unused in controlled mode. Keep the global stop and outbound access closed until verification is complete. Reconcile missing usage through the provider dashboard and retain the application hold until it is understood. The application ceiling is an admission control. Vendor billing may differ if the provider reports an unexpected request outcome.

## Local verification

The test double exercised real PostgreSQL admission and observed the committed provisional reservation during both count calls. It observed the exact combined reservation during both generation calls, persisted the token counts, checked idempotent replay, and confirmed that an ambiguous copy failure retains the hold and blocks further admission. Transport stubs exercised the installed SDK with the exact JSON payloads, no retries, and the pinned model and processing tier. The local preview reported mock mode and closed registration throughout. Existing examples and human scorecards were left intact.

The local Marketing regression completed all 20 stages. Unit/security sweep 324 passed, 0 failed, 110 skipped in the no-database run. PostgreSQL sweep 140 passed, 0 failed, and the dedicated admission case was run separately (1 passed, 0 failed, 4 filtered). Both authenticated browser runs passed (1,962 and 1,973 checks), as did PDF intake, the D2 demo, closed registration, types, lint and build. After the last configuration and transport adjustments, the eight focused tests and both focused PostgreSQL checks passed on the final sources. The earlier offline campaign fixtures were not regenerated.

Test evidence is in `/private/tmp/wirkfaden-counted.3GXtVu/evidence/summary.json`. Focused logs are `final-focused.log`, `final-admission.log`, and `final-config.log` in the same QA root.
