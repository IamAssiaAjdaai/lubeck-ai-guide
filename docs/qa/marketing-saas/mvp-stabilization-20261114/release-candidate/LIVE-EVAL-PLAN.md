# Proposed live Copywriting V2 evaluation

Status **NO-GO to execute**. This document proposes an experiment for separate authorization. Use the revised offline Packs as paired controls and the same confirmed synthetic facts in both arms. Keep ordering and source labels private during scoring.

| Case | Channel | Test |
| --- | --- | --- |
| WF01 · office cleaning | Instagram | Service, email process and preparation serve different purposes. Short opening. No invented address, DM, image or result. |
| WF02 · notebook shop | Facebook | Product and assortment language. Only the confirmed contact form. No fabricated link, price or availability claim. |
| WF03 · training business | LinkedIn | Professional register, participant count and email route. No claims about certificates or learning outcomes. |
| WF04 · bicycle repair | Instagram | Insufficient input. Require the admission denial before provider initialization. Zero provider requests. |

Require an exact provider, model and rate card, confirmed access and data handling, and a fixture hash and prompt version for each case. Use a fresh isolated account/project and synthetic-only storage, with operator-owned server credentials. The current workspace is demo-only by design. A separately reviewed isolated runner may invoke the current planner and V2 adapter with the same admission, structured output, claim, quota and spend checks. Do not route around that guard by changing the customer workspace. Test the runner offline before enabling outbound traffic.

## Proposed limits

- Three admitted Packs, at most two sequential calls per Pack, six calls total, one in flight, zero retries or regeneration. Use one idempotency key per case. Keep images and video disabled.
- The existing planner ceiling is 3,000 output tokens and V2 is 1,800. Combined ceiling 4,800 per Pack and 14,400 total. Require the existing serialized input bound of at most 24,000 per Pack and 72,000 total reserved input units. The bound uses serialized bytes and fixed padding, so record tokenizer estimates before approval and actual provider token counts after each call.
- Proposed experiment envelope **€0.75 total** and **€0.25 per Pack**. These are requested admission ceilings. For an initial tariff screen, with model rates in EUR per million tokens, require `24,000 × input_rate + 4,800 × output_rate ≤ 250,000` micro-EUR per Pack, using conservative FX and any applicable fees. Example ceiling rates of €4 input and €20 output per million imply an estimated €0.192 per Pack and €0.576 total before any fee adjustment. These are hypothetical rates. Pin the actual tariff, verified billing units, FX date and overhead before authorization. If planner and writer use different tariffs, independently bound both or use the maximum applicable rates.
- The existing app allows up to €0.75 reserved per Pack. Its shared budget and billing estimates do not enforce the proposed tighter experiment envelope. Require the isolated runner to reserve the full experiment cost, limit admissions, and catch charges outside expectation. Verify available provider-side controls and whether they can enforce the liability bound. Remain NO-GO if the owner-required maximum liability cannot be reliably bounded. A request timeout or monthly alert cannot serve as a hard per-request cap.

## Stop and reconcile

Default provider disabled. During an authorized window use a server-only enable switch, app admission stop, short expiry and outbound access restricted to the chosen endpoint. Stop admitting requests on a missing usage record, timeout, invalid or unsupported content, quota or ledger discrepancy, overrun, unexpected retries, or disabled flag. Close egress, disable the provider, stop the worker, and revoke or suspend the isolated credential when appropriate. Preserve uncertain reservations for operator reconciliation against provider usage or invoice data. Record per-stage usage, timestamps, model, output hash, charges, and reconciliation decision. Keep reviewer outputs and internal logs restricted. Discard the isolated synthetic environment after evidence retention.

## Scoring

Two independent reviewers grade paired outputs with the same seven 1–5 editorial scores and separate SME usefulness, context and plan scores. Score each case and post before revealing the variant. Record exact unsupported statements, false blocks, missing facts, distinct angles, corrections and active time. Report distributions and worst cases. Apply the frozen thresholds in the reviewer packet, including zero critical unsupported or missed claims and three useful and supported angles. A malformed or blocked admitted Pack counts as a failure. WF04 is an admission-control result outside the editorial denominator. A successful experiment supports a later decision and carries no production release approval.
