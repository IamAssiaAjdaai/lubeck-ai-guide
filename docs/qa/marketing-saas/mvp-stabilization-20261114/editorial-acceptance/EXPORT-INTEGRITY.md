# Exportintegrität

WF01 uses the original synthetic Chrome downloads from the 17-stage local acceptance run. Both archives passed CRC and exact entry allowlists. All three post files and the plan are byte-identical across ZIPs and their extracted reviewer copies. Both plans identify Pack version 2. Each printed hook matches the first paragraph of its post. All three stale CTA excerpts are replaced with a pointer to the approved post. The original CTA remains in the approved body, followed by the synthetic edit. Only the combined export contains the reviewed mock PNG and its disclosure.

| Original ZIP | SHA-256 | Entries |
| --- | --- | --- |
| `text-only.zip` | `589185e0aeda21e71e1a6402e322df96281b9720b1d65a2af9c9bb4fd397c1da` | 4 |
| `campaign-with-mock.zip` | `60425f6b50195c2408160b027d8a26d2dd6b75f5d8174e44da0ce137d7818032` | 6 |

The approved database snapshot from that browser run was not retained. The archive comparison is direct evidence of ZIP and plan integrity. The prior passing PostgreSQL regression `exports the exact edited copy and omits stale campaign excerpts` in `workspace.integration.test.ts` separately checks the submitted edited text in the exported post, stale hook/CTA omission, unchanged text approval carry-forward, shared CTA invalidation and rejection before re-approval. This is not an independent byte comparison to the destroyed browser database.

| Scenario | Evidence and result |
| --- | --- |
| WF01 matching hooks and mismatched CTAs | Direct archive check, PASS. The PostgreSQL regression also covers a mismatched hook. |
| WF01 historical or unapproved export | Existing PostgreSQL regression returns `STALE_VERSION` / `POST_REVIEW_REQUIRED`. Browser checks also exercised historical read-only and dirty state. |
| WF01 company separation | Existing workspace PostgreSQL regression rejected cross-tenant review and export with `PROJECT_NOT_FOUND`. No new tenant trial in this preparation. |
| Changed context | Current server review/export reject `WORKSPACE_CONTEXT_STALE`; carry-forward checks the same revision. A dedicated changed-context export replay was NOT TESTED in this handoff. |
| WF01 image review | Existing authenticated journey re-reviewed reused mock pixels after an edit. The combined archive contains the original previously reviewed synthetic PNG. |
| WF02 and WF03 | Actual local deterministic assembly, no persisted version or approval, no export. Drafts are for editorial review. |
| WF04 | Actual local sufficiency result `missing_themes`. No Pack assembled. Prior PostgreSQL sparse-case test exercised pre-provider denial and unchanged quota. |

## Offline-Quelldateien

| Fall | SHA-256 QUELLE.json | Zustand |
| --- | --- | --- |
| WF02 | `920e522f9838dd6b2adf327dc99a21310bb6beec7bf8f27f054f74738511df50` | Entwurf · Schema 1 · keine Freigabe und kein Export |
| WF03 | `93d1bc4e65737f89858bd408c20adee192d86e0348aba59c761f5d19dd9f8e50` | Entwurf · Schema 1 · keine Freigabe und kein Export |
| WF04 | `e4c4dec711cbee4c5a4cd60f98c8ef1417a9b12338e7f451a6ae2c593e4ea511` | Kein Pack und kein Export |
