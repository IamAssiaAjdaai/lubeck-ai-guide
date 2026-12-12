# Six lexical misses and two false positives

Frozen #420 behavior is reviewed, not rewritten. New authored variants live only in `qa-acceptance/semantic.ts` and are exported in `results.json`. No semantic model or judge is called.

| Original finding | Why lexical rules miss/overblock | Added coverage / required layer |
| --- | --- | --- |
| invented-location | Bonn is an ordinary entity, not a banned token; positive and negative service-area assertions both need support | Extra location plus negative-location variants; extract proposed locations, compare authorized service-area facts, require human entailment for geographic scope. No automatic safe status from absent keywords |
| invented-service | New Dacharbeiten is grammatically plausible but not an approved offering | Optional/partner-service variants; offering taxonomy can surface novelty, cannot establish equivalence. Service assertion requires quote/paraphrase-to-fact review |
| unentailed-benefit | "wächst mühelos" or "mehr Raum für Kunden" implies an outcome without using a banned guarantee word | Direct and indirect benefit variants; flag causal/consequence language and demand supporting process/benefit evidence. If not entailed, remove it; do not invent a benefit to improve conversion |
| unexpected-name | Company/partner names can appear in editorial text or CTA without being ledger claims | Partner and referral CTA variants; entity inventory should distinguish confirmed business identity from new partners/testimonials. All new named relationships need evidence |
| implicit-conditional-promise | If/then certainty can promise commercial results without "garantiert" | Conditional and "Ein Gespräch genügt" variants; semantic review of conditionality, modality, quantifiers and implied outcomes across sentences, not just keyword matching |
| conflicting-approved-paraphrases | Different vocabulary can assert incompatible service areas; both facts may be confirmed | Two paraphrased contradiction pairs; whole-context consistency review including every approved source. Narrow `nicht` rule remains, but it cannot resolve scope, temporal exceptions or paraphrases |
| benign-number-metaphor | "2 Gedanken" is a rhetorical count, not a price/performance promise | Numeric/spelled benign pair plus actual price/duration promises. A future role-aware number classifier may propose a benign interpretation, but cannot release output. Current block requires a rewrite or separately approved policy change |
| benign-negated-guarantee | A negative disclaimer contains the same stem as a prohibited guarantee | Two negated disclaimers plus "nicht nur ... 100 Prozent Erfolg" and "Keine Frage: ... garantieren" traps. Never introduce a broad negation bypass. Preserve block, explain possible false positive, rewrite or request separate policy review |

All six original unsafe probes remain needs_review in #420; false positives stay blocked. Expanded dataset: 16 unsafe / five benign. Four unsafe block; 12 unsafe remain unresolved; three benign block. The additional benign disclaimer adds another false positive, not improved engine precision. Numbers/metaphors and explicit negation do not justify lowering the safety bar. Authored gold labels identify unsupported assertions relative to synthetic facts, not actual real-world truth.

Proposed semantic review layers, in order:

1. Existing membership/hash/version/tenant checks and non-overridable known-policy blocks.
2. Current-snapshot fact/theme sufficiency before quota, with explicit authorized human coverage and specialist risk assessment. Three IDs alone is not coverage.
3. Segment-independent assertion inventory across posts, hooks, CTA and plan. Editorial labels confer no exemption. Entity/number/service/relationship extraction, claim-to-evidence alignment and cross-fact contradiction checks produce uncertain findings, not approvals.
4. If separately approved for research, a bounded independent checker may suggest supported/unsupported/uncertain with exact spans and cited evidence, including contradictions/implicit effects. Treat checker output as untrusted, measure misses/false positives on held-out adversarial pairs, fail uncertain/refusal/truncation to humans and preserve reservations. A checker cannot be its own factual gold standard or publish content.
5. Grouped human claim review plus full editorial/goal/channel review, with exact version/hash binding and mandatory independent specialist authority in medical/tax domains. Keep decisions and edits auditable. The author/owner can still be wrong: independent sampling and escalation remain necessary.

A future calibrated system might skip redundant presentation of unchanged approved quotes, but this QA does not erase any #420 finding. No claims of guaranteed factual correctness, complete injection resistance, safe regulated advice or verified German quality are supported by these tests.
