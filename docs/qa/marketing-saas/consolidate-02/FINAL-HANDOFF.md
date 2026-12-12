# MKT-CONSOLIDATE-02 — final owner handoff

PASS for authorized local preservation; merge/release remain BLOCKED.

Branch `codex/mkt-consolidate-01`. Final HEAD `3d34f1103c3b9cf4e4850903a0d01d29f9c6a7f2`.

| Local commit | Message | Changed paths |
| --- | --- | ---: |
| `edc5226f8ee9096a17d129c026a5af0744419a4e` | feat(marketing): preserve canonical D2 and Concept A application |158 |
| `3d34f1103c3b9cf4e4850903a0d01d29f9c6a7f2` | docs(marketing): record local acceptance and synthetic asset provenance |17 |

175 distinct newly committed files. Exact lists in FINAL-LOCAL-LEDGER.json; application hashes in APPLICATION-FILES.json. 260 original430-inventory paths deliberately excluded, plus fresh local audit/browser results. All remain on disk. Tracked working tree clean; index empty; untracked holds are intentional. No amend/reset/rebase/cleanup.

Direct verification:1627 unit tests on the exact staged-tree copy (0 failed,238 skipped);117 isolated DB checks (0 failed/skipped);271 demo browser checks;25 closed-auth checks;22 post-commit focused regressions. Marketing UI/API types, Vite build and focused lint pass. Existing257-check full authenticated journey reused, with unchanged product code. Prior1726 unit total includes99 research tests deliberately outside these commits. Details and limitations: LOCAL-COMMIT-ACCEPTANCE.md / TEST-RESULTS.json.

Preservation after commits:1209 original dirty file hashes and117 protected Human Review hashes still match. Original checkout HEADs and indexes unchanged. One subsequent dirty-path addition preserved. New Git-history blob scan matches0 actual local DB/auth/session/login secrets;0 provider/private keys or operator-home paths;0 CITYWALK changes. Synthetic negative-test strings are inert fixtures. Eleven D2 images and eight QA screenshots reviewed; local asset paths stripped from provenance, public release rights remain separately gated.

Runtime still on http://127.0.0.1:3208/; health confirms demo mode and registration closed. Existing local runner forces real-image transport/spending approvals off and strips inherited provider keys, with outbound guard. No live generation, real email, billing, spending, production DB/infra changes or publication. Read-only remote verification confirms develop d080f5186572df2c8d2e8a39d255a6a8be1f59bb and main88191e77e55a489804c49bccccf6307b5876b41d unchanged; consolidation branch absent remotely.

Next: separately resolve approved host helper naming/build blockers, adapt canonical Marketing CI without dropping security checks, and verify deploy hooks disabled. Only a new explicit owner authorization may push these exact commits and create one Draft PR targeting develop. Exact-commit CI and owner visual acceptance precede any separately authorized merge/release. Do not merge the historical Draft stack wholesale. External paid pilot and providers remain NO-GO.

This final ledger/handoff is local-only and intentionally uncommitted; it records the exact final documentation commit without self-reference or a third bookkeeping commit.
