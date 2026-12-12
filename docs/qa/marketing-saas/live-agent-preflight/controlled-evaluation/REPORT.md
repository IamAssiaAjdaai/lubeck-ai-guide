# Controlled text evaluation · 15 November 2026

**Execution blocked at the financial preflight.** Live runs 0/3. Requests to the OpenAI API 0/6. Retries 0. Spend incurred by this evaluation €0. No live latency, token usage, provider receipt or live creative output exists. Dedicated-project model access and billing configuration remain unverified. Independent human acceptance is pending.

The existing local preview reports `demo=true`, `liveTextWorkspace=false` and `localRegistration=false`. Runtime source and prior local work are retained at `bc263a684d2e83b975780bdec2b5471ec45a0d82` plus the existing uncommitted candidate. Only this evaluation folder was added.

## Financial preflight

The [GPT-5.6 Terra model page](https://developers.openai.com/api/docs/models/gpt-5.6-terra) lists Responses and Structured Outputs, a 1,050,000-token context and a 128,000-token model output limit. Standard rates are $2 per million uncached input tokens, $0.20 per million cached input tokens and $12 per million output tokens. Over 272,000 input tokens per request the full request uses higher rates. The app uses two independent `POST /v1/responses` calls per campaign, with output limits of 3,000 and 1,800, 20-second SDK timeouts, no tools, no SDK retries and `store:false`. Across three campaigns the configured maximum output is 14,400 tokens. At the listed standard rate that output alone would cost $0.1728 before input. Public catalog availability is verified. Access for the intended project, its credential, effective service tier and provider-side spend settings remain unverified.

The measured byte counts include the actual serialized request bodies and their Structured Output schemas. The app ledger uses message bytes plus a buffer. It reserved no money in this run. The table gives what the app formula would reserve using the previous preflight's €3/€18 rates per million. [OpenAI's counting guide](https://developers.openai.com/api/docs/guides/token-counting) explains that request framing and schemas affect billable input tokens. These byte counts and the model context limit give no useful verified upper bound under the experiment's budget. [OpenAI's spend limits](https://developers.openai.com/api/docs/guides/spend-limits) apply with a propagation delay, so spend can exceed a project setting.

| Case | Requests sized locally | App reservation estimate |
|---|---:|---:|
| LE01 · Cleaning | 3,785 + 6,591 bytes | €0.114573 |
| LE02 · Craftsmanship | 3,780 + 6,590 bytes | €0.114555 |
| LE03 · E-commerce | 3,798 + 6,625 bytes | €0.114714 |
| Total | Six generation payloads | €0.343842 |

The project-specific credential is the first missing dependency. Use the secure selection flow to identify the dedicated evaluation project and confirm the model in that project's model list. Verify standard service pricing and establish a conservative maximum for the six **exact** request bodies, including structured schemas, both output limits, premiums and exchange-rate headroom, using a vendor-verified bound or equivalent enforceable control. OpenAI's token-count operation is a separate provider request. If using it, account for those calls in the six-request cap or obtain explicit approval for a separate preflight allowance before invoking it. Keep the €0.75 application cap unchanged. No provider setup or activation was performed.

## Matched offline controls

The [case data](cases.json) supplies the complete fictional approved fact sets and writing preferences. The [control outputs](offline-controls.json) were produced by the existing deterministic template path with outbound access blocked. The three distinct source themes gate passed in all three cases. These results characterize the controls and contain no human scores.

| Case | Posts | Distinct hooks | Observation |
|---|---:|---:|---|
| LE01 · Düsseldorf office cleaning / LinkedIn | 3 | 2 | The offer and preparation posts repeat “Was bieten wir an?”. The preparation post does not answer that opening. E-mail is supported by the fixture. |
| LE02 · Bremen cabinetry / Instagram | 3 | 3 | The body includes the relevant details about sloping ceilings and project preparation. The first hook is generic. The form CTA follows the approved route. |
| LE03 · German stationery shop / Instagram | 3 | 3 | The copy reflects the A5 undated planner and support form, but reads like a service inquiry. The Pack contract has no product-sales goal. This local control uses visibility and a shopping audience as a proxy. A matched comparison can assess product relevance and buying guidance. Direct sales-goal support remains untested. |

Preparation artifacts are local drafts. The live-vs-control comparison, latency, tokens, reported charges and generated reviewer campaigns remain blocked. The [blank reviewer sheet](reviewer-scorecard.csv) is ready for two independent copies after output exists.

For handoff, use one code per variant and independently randomize A/B mapping for each case. Give reviewers the approved facts, commercial intent, audience, channel and desired tone, with posts and CTAs preserved exactly. Keep provider/model, measure of latency and variant key out of the reviewer material. Each reviewer scores each axis from 1 (unsuitable) to 5 (ready for this audience and channel) independently. For any score below 4 or any unsupported claim, identify the exact post, quote the relevant clause, cite the fixture fact ID where applicable, and state the smallest editorial fix. Flag invented prices, guarantees, links, addresses, certifications or outcomes as critical. Treat zero unresolved critical claims as a separate gate. Compare both independent scorecards after submission. The operator separately records each phase's elapsed time and provider metadata and reconciles the provider's cost record against the app ledger.

Reproduce the local controls from the repo root with `env -u OPENAI_API_KEY node --conditions=react-server --import tsx docs/qa/marketing-saas/live-agent-preflight/controlled-evaluation/run-offline.mjs`. The script constructs the demo provider and measures request JSON locally. It does not call token counting or generation APIs.
