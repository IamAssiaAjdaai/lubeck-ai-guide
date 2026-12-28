# Semantic Retrieval (Phase 2) — Design Proposal

Status: **Draft proposal. No implementation, no ticket, no migration yet.**
Parent architecture: [context-engine.md](./context-engine.md) (Phase 2 — semantic retrieval)
Related invariants: `AGENTS.md` (trust boundaries), `docs/agent/CITYWALK_ARCHITECTURE.md`

## 1. Why this document exists

CITYWALK already ships a grounded RAG pipeline for the AI guide, but its retrieval step is purely lexical and place-scoped. `context-engine.md` names pgvector as the preferred first Phase 2 option. This document turns that sentence into a reviewable design, so a ticket can be cut from it.

It is also intended as a learning vehicle: every step below is small, measurable and reversible.

## 2. Current state (verified in code)

| Stage | Implementation |
|---|---|
| Entry | `src/app/api/guide/route.ts` |
| Trusted chunk source | `getVerifiedKnowledgeProvider` (`src/lib/verifiedKnowledge.server.ts`), backed by `verified_knowledge_chunks` joined to `places` and `content_sources` |
| Chunk fields | `id`, `placeId`, `sourceId`, `locale`, `text`, `topics[]`, `priority`, `isActive` |
| Scope filter | per place: `citySlug` + `placeSlug` + `locale` + `isActive` |
| Ranking | `retrieveVerifiedKnowledge` (`src/lib/knowledgeRetriever.server.ts`): lexical score, `limit: 2` per place |
| City background | `__city_context__` pseudo-place, accepted only when `score > 0` and a non-generic topic word appears in the question |
| Source locale | fixed `GUIDE_KNOWLEDGE_SOURCE_LOCALE = "en"` |
| Generation | Groq SDK, model `openai/gpt-oss-20b`, structured answer |
| Guardrails | `usedChunkIds` must reference retrieved chunks; `hasUnsupportedYear` rejects unsupported years; rate limit and daily allowance |

There are no embeddings, no `pgvector` extension and no vector columns.

### Known limitations of lexical retrieval

1. Paraphrase misses: "Why was the old gate built?" may not match a chunk that says "fortification" and "city defence".
2. Cross-language questions: the question may be Arabic or French while chunks are English-only.
3. Per-place scoping means a question that is not about the current stop cannot discover the right chunk elsewhere in the city.
4. `limit: 2` and topic-word matching are hand-tuned heuristics that are hard to evaluate.

Phase 2 must be justified against these, with numbers (section 8), not intuition.

## 3. Goals and non-goals

Goals

- Improve recall for paraphrased and cross-language questions over **already verified** chunks.
- Keep all current trust, locale, and grounding guarantees unchanged.
- Run inside PostgreSQL (pgvector). No separate vector database.
- Ship behind a flag, with a measurable evaluation set and a safe fallback to the current retriever.

Non-goals

- Replacing SQL/lexical filtering with embeddings (`context-engine.md`: "Do not replace deterministic filters with embeddings").
- Embedding unverified, draft, or CMS-only content.
- Changing prompt, structured-answer schema, or the grounding guard.
- Agentic multi-step retrieval (that is Phase 3).
- Any change to planner, tours, audio, or commerce.

## 4. Trust boundaries (must not move)

From `AGENTS.md`:

- CMS publication does not confer RAG/source trust. Only chunks that are `is_active` **and** attached to an approved `content_sources` row are eligible. Embedding is a derived index over that set, never a way into it.
- Verified knowledge, source attribution and media/audio approval stay independent.
- Audio and locale remain exact-locale. An English chunk is never presented as Arabic or French text. Cross-language retrieval may *find* an English chunk for an Arabic question; the answer is still generated from, and attributed to, that English chunk.
- Secrets stay server-only (embedding provider key never `NEXT_PUBLIC_`).
- Public DTOs do not expose embeddings, actor IDs, or staff metadata.
- Imports and embedding backfills are explicit operational commands, never part of the Vercel build.

Consequence: the vector index must be filtered by exactly the same predicate as `listVerifiedChunks`, and deactivating or editing a chunk must invalidate its embedding.

## 5. Proposed design

### 5.1 Hybrid retrieval, not vector-only

```
question
  -> hard filters (city, locale, isActive, approved source)      [SQL, unchanged]
  -> candidate set A: current lexical retriever                   [unchanged]
  -> candidate set B: vector top-k within the same filtered set   [new]
  -> merge + rerank (reciprocal rank fusion)
  -> bounded context (same limits as today)
  -> existing prompt + LLM + grounding guard
```

Reciprocal Rank Fusion is chosen first because it needs no score calibration between lexical and cosine scores. Weights can be tuned later using the evaluation set.

### 5.2 Storage (additive migration)

Separate table, so the trusted chunk table is untouched and rollback is a table drop:

```
verified_knowledge_chunk_embeddings
  chunk_id            uuid  PK, FK -> verified_knowledge_chunks(id) ON DELETE CASCADE
  embedding_model     text  NOT NULL        -- e.g. provider/model id
  embedding_dim       int   NOT NULL
  embedding           vector(<dim>) NOT NULL
  content_hash        text  NOT NULL        -- hash of chunk text at embed time
  created_at          timestamptz NOT NULL
```

- `CREATE EXTENSION IF NOT EXISTS vector;` in the migration (additive, reviewable).
- Index: HNSW with cosine ops. At the current corpus size (hundreds to low thousands of chunks) an exact scan is also acceptable; the index is added once corpus size justifies it. Decide in the ticket after measuring.
- Staleness rule: an embedding is usable only if `content_hash` equals the hash of the current chunk text and the model matches the configured one. Otherwise the chunk is retrieved lexically only.
- Dimension is pinned per model; changing model means a new backfill, not an in-place edit.

Open question: confirm the managed Postgres used for Preview and Production supports the `vector` extension before committing to this. Preview and production databases and keys must stay isolated.

### 5.3 Embedding generation

- Explicit CLI command alongside `scripts/manage-verified-knowledge.ts` (for example `embed` and `verify-embeddings` subcommands). Idempotent, resumable, dry-run by default.
- Never runs from the build, from import, or from request handlers.
- Question embedding happens at request time, server-side, with a short timeout. On any failure, timeout, or flag-off, the system falls back to today's lexical retrieval. The guide must never become less available because of embeddings.
- Cost and latency are logged through the existing operational event mechanism, without logging question text beyond current practice.

### 5.4 Multi-locale

- Keep `GUIDE_KNOWLEDGE_SOURCE_LOCALE = "en"` for chunk text in the first iteration.
- Use a multilingual embedding model so Arabic/French questions can match English chunks.
- Do not add translated chunks in this ticket. Translated verified chunks would be a separate, editorially approved content task.

### 5.5 Scope widening

Today retrieval is per place. A semantic pass over *all verified chunks of the city* is the main recall gain, but it changes what the model may cite. Proposed rule, to be confirmed by product:

- Current place chunks keep priority and the existing `current` role.
- Chunks from other places may only be returned with role `city`/`visited` semantics that the prompt already treats as non-evidence for the current place.
- No chunk from an unvisited place is allowed to support a claim about the current place.

If this rule cannot be satisfied cleanly, ship the first iteration with per-place scoping only.

## 6. Rollout

1. Flag `GUIDE_SEMANTIC_RETRIEVAL` (server-side env, default off).
2. Shadow mode: compute vector candidates, log recall comparison against the lexical result, still answer lexically.
3. Enable for internal/preview traffic.
4. Enable broadly only after the evaluation gate (section 8) passes.
5. Rollback: flag off. Embedding table can remain unused or be dropped by a follow-up migration.

## 7. Risks

| Risk | Mitigation |
|---|---|
| Semantic match surfaces a topically close but factually irrelevant chunk, and the model answers confidently | Minimum similarity threshold, keep `usedChunkIds` validation, keep `insufficient_evidence` path |
| Stale embeddings after chunk edit | `content_hash` check, verify command in CI-safe form |
| Unverified content leaks into the index | Embeddings only created through a query using the same predicate as `listVerifiedChunks`; integration test asserts inactive and unapproved chunks never appear |
| Latency and cost on the guide route | Timeout plus fallback, cache by normalized question, existing rate limits remain |
| Extension unavailable on a hosted database | Verify first; blocker for the whole ticket |
| Scope creep into Phase 3 | Out of scope, see non-goals |

## 8. Evaluation (gate before enabling)

- Build a small labelled set (target 50 to 100 questions) from real or realistic guide questions: question, expected chunk ids, or "should be insufficient_evidence".
- Include paraphrases, Arabic and French questions, off-topic questions, and adversarial questions that must not ground.
- Metrics: recall@k and MRR for retrieval; share of grounded answers with valid `usedChunkIds`; false-grounding rate on "should be insufficient" questions.
- Gate: recall improves over lexical baseline and the false-grounding rate does not increase. Report actual numbers in the PR.

## 9. Test plan

- Unit: RRF merge, threshold, staleness logic, fallback on embedding failure.
- Integration (PostgreSQL): inactive or unapproved chunk never returned; cascade delete; model or hash mismatch ignored.
- Route tests: existing `route.test.ts` and grounding tests stay green with flag off; add flag-on cases with a fake embedder.
- Standard gate from `AGENTS.md` (`test:run`, `lint`, `tsc`, `build`, `db:generate`, `db:migrate`, `db:verify`, `git diff --check`).

## 10. Proposed ticket breakdown

1. Spike: confirm `vector` extension on Preview and Production Postgres; choose embedding model and dimension.
2. Evaluation set and lexical baseline measurement (no product change).
3. Migration plus embedding CLI and backfill (Preview only).
4. Hybrid retriever behind flag, shadow mode logging.
5. Evaluation report, decision to enable.

Classification per ticket: Mobile Core (guide used by the native app through the same API) not affected in UI; Public Web not applicable; Admin Web optional later (embedding status visibility).

## 11. Open questions

- Which embedding provider and model, given the existing Groq setup does not provide embeddings?
- Is cross-place semantic retrieval acceptable under the current prompt's evidence rules (section 5.5)?
- Does the hosted Postgres allow `CREATE EXTENSION vector` in Preview and Production?
- Expected corpus growth, to decide HNSW now or later.
