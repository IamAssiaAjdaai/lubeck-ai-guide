# MKT-CREATIVE-04B — One-image preflight

**NO-GO for execution. PASS for preparing an offline, reviewable preflight.** Proposed budget remains **€0.10**, authorized spend remains **€0.00**. No generation, OpenAI management API request, credential inspection/activation, project creation, billing setting change, production change, commit, push, merge or deployment occurred. Public documentation retrieval is the only provider-site interaction. No product code or earlier evidence was modified.

Branch `codex/mkt-creative-01-foundation`; HEAD `4810ce7986bed93dc8b37ce83c299cb66650db2f`. Continue from the existing Creative-04 implementation. Mobile/native: not applicable; existing Public Web and authenticated Marketing Web are unchanged.

## Exact proposed request and approval boundary

Keep `gpt-image-2.5-flare-2026-09-08`, publicly listed as an available snapshot. Free-tier access is not listed; actual paid account/project model access remains **unverified**. Organization verification may be required. A documented model is not proof that this account can use it. [Model](https://developers.openai.com/api/docs/models/gpt-image-2.5-flare), [access guidance](https://developers.openai.com/api/docs/guides/image-generation#overview).

`POST https://api.openai.com/v1/images/generations`: `n=1`, `quality=low`, `size=1024x1024`, `output_format=png`, `background=opaque`, `moderation=auto`, `stream=false`. No input images, references, editing, streaming or partial-image events; `partial_images` is omitted because this is non-streaming. No `auto` quality/size, deprecated `response_format`, alternate model, mainline Responses model or automatic retry. These options match the existing disabled transport. [Request reference](https://developers.openai.com/api/reference/resources/images/methods/generate).

Exact body: [request.proposed.json](request.proposed.json), generated with the **existing pure request factory**, not a parallel implementation. [Request evidence](request-evidence.json) records its SHA-256 and **957 UTF-8 prompt bytes**, below the existing 8,192-byte bound. Reproduce without network or credentials:

```sh
node --conditions=react-server --import tsx docs/qa/marketing-saas/creative-04b/reproduce-request.mts
```

Synthetic SME: **Beispielklar Büroservice (fiktiv)**. Its two proposed facts are that it is a fictional office-cleaning business serving small office teams. No locations, prices, staff, facilities, guarantees, certification or customer outcomes are asserted. The visual is an abstract illustration using Green B colors. No logo or photo reference is used. [Proposed context and post](business-context.proposed.json).

**These facts are authored and proposed, not owner-approved.** Before any future request, the owner must approve this exact context/post and confirm the facts through the existing workflow in a fresh synthetic project. The resulting live brief hash and immutable Pack version must be separately bound to that actual project. Placeholder IDs in the reproduction fixture are not a persisted project or a human approval. The final wire-body hash must still match this proposal; otherwise stop for reapproval.

## Cost calculation: useful estimate, no reliable maximum liability

Published Standard rates are **USD per million tokens**: text input $5, image input $8, image output $30. Zero input images; no batch/cache discount or extra Responses model cost assumed. [Official pricing](https://developers.openai.com/api/docs/pricing).

The image guide's calculator, directly inspected with **GPT Image 2.5 / low / width 1024 / height 1024**, shows **196 estimated output tokens = $0.00588 output cost**. This is an estimate, not a contractual maximum. The current guide has a 2.5 calculator although the model page still cautions against using the older Image 2 calculator; use the verified 2.5 selection. [Current calculator](https://developers.openai.com/api/docs/guides/image-generation#cost-and-latency).

Use an intentionally generous **8,192-input-token planning allowance**, even though the proposed prompt is only 957 bytes. No model-specific token count was measured; the byte limit is not asserted to be a guaranteed billable-token maximum.

```text
USD estimate = (8,192 × $5 + 196 × $30) / 1,000,000 = $0.04684
EUR estimate = $0.04684 / 1.1205 = €0.04180277 before fees/tax
Illustrative only: × 1.19 tax × 1.03 FX fee = €0.05123765
```

The ECB reference on **22 October 2026** is **1 EUR = 1.1205 USD**. This is an indicative reference, not the card/provider settlement rate or a future FX guarantee. [ECB dated reference](https://www.ecb.europa.eu/stats/shared/pdf/eurofxref.pdf?9da42029fbb41561c4ba91bf07ce3f56=). The 19% tax, 3% fee and zero fixed fee are arithmetic examples, not verified account charges or tax advice. Actual billing currency, conversion, rounding, fees and tax treatment require owner confirmation. No API-credit purchase is authorized.

**€0.10 is defensible as a planning allowance under those assumptions, not as guaranteed maximum liability.** We have no provider-enforced per-request euro cap, documented hard maximum output charge/overshoot for this request, or bounded all-in FX/fees/taxes. The calculator estimate does not close that gap. Exact maximum liability remains **not established**. Details are machine-readable in [cost-evidence.json](cost-evidence.json).

## Billing and enablement safeguards

| Control | Directly verified vs outstanding | Limitation |
| --- | --- | --- |
| Dedicated **OpenAI API project** | **BLOCKED / unverified**; no management API call or project creation | A local PostgreSQL database is not an API project. Owner must supply redacted account evidence later. |
| Provider hard limits | **Documented**, not account-verified or changed | Current official docs offer optional monthly organization/project hard enforcement, but explicitly permit overshoot during propagation. It is not a per-request guarantee. |
| Prepaid / auto-reload | **Not configured or funded** | Prepaid exhaustion can lag and leave a negative balance; disabling recharge does not prove a €0.10 cap. |
| Server enablement | **PASS source + offline tests** | Environment-only transport/spend/price-bound assertions; kill switch defaults on; deadline ≤1 hour. No customer flag-setting route. Assertions are operational gates, not vendor liability proof. |
| One admitted request | **PASS existing implementation/tests** | Real mode forces 1 monthly global attempt, 1 active image and €0.10 reservation under a database lock. Fresh single-owner DB is required. This limits app dispatch, not other uses of a shared API credential. |
| Idempotency / concurrency | **PASS existing offline tests** | Atomic local claim prevents duplicate dispatch; do not assume the provider honors its idempotency header. No retry after timeout/error. |
| Unknown charges | **PASS existing code and regression evidence** | Real success/failure, cancellation, expiry or interruption retain reservation/capacity; no automatic zero settlement or second attempt. Timeout cannot recall vendor work. |
| Customer/public activation | **PASS for enabling** | Customer JSON cannot change environment configuration or provider selection. **After operator activation**, any otherwise authorized tenant could compete for the one slot: current server has no experiment-owner allowlist. Use only a fresh single-owner loopback QA DB, not a multi-user environment. |
| Secret handling / export | **PASS source + existing intercepted tests** | Lazy server-only secret resolver, no key in request body/browser/export; final image+post review binds exact output before attach/export. No credential was inspected here. |

Current [official spend-limit documentation](https://developers.openai.com/api/docs/guides/spend-limits) supersedes older indexed guidance describing project limits solely as soft alerts. Its warning about non-instant enforcement still prevents a guaranteed per-request ceiling. [Prepaid limitations](https://help.openai.com/en/articles/8264644-setting-up-and-managing-prepaid-api-billing). Do not change shared organization limits, silently increase the proposal or fund a minimum prepaid purchase to bypass this task's zero-spend boundary.

Ordinary-customer audit: the strict image command schema rejects added `provider`, `model`, `realImage`, transport-enable, spend-approval and price-bound fields; all six probes passed. Server configuration is built before HTTP requests; verified authentication, tenant authorization and Origin checks precede mutations. Provider secrets/flags are not accepted from the browser. Supporting hashes and probes are in [request-evidence.json](request-evidence.json) and [verification](VERIFICATION.md). This establishes the inspected boundary, not a production penetration-test certification.

## Required owner decision and smallest remediation

**Keep NO-GO.** Obtain written provider-level evidence establishing a maximum charge for this exact one-image request, including hard-limit overshoot/billing treatment, plus a bounded currency/fee/tax conversion within **€0.10**. A fixed-charge contractual arrangement or explicit maximum-token/maximum-charge guarantee would suffice only if it applies to this exact endpoint/model and its failure states. A monthly limit checkbox or dashboard estimate alone does not.

If no such evidence is available, **there is no permitted live execution under the current guaranteed €0.10 requirement**. Keep using the offline fixture. Asking the owner to accept an explicit unbounded-overrun risk or a different budget would be a separate changed-scope decision, not authorization already granted here. No new platform, model migration, proxy, wallet purchase or product feature is necessary or implemented in this preflight.

After that evidence, the remaining smallest operational steps are a dedicated API project/restricted credential approved separately, actual model eligibility, a fresh single-owner local database, exact fact/brief owner approval and a short execution window. [Redacted checklist and one-request rollback procedure](OWNER-AUTHORIZATION-AND-RUNBOOK.md). [Preservation and separate commit plan](PRESERVATION-AND-COMMIT-PLAN.md).
