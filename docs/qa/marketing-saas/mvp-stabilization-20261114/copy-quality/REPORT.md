# Wirkfaden · Offline-Copy-Regression WF01–WF04

Branch `feat/wirkfaden-mvp-integration-20261102` at `bc263a684d2e83b975780bdec2b5471ec45a0d82` with the existing local stabilization changes. The source `REVIEW-RESULTS-Redaktion.csv` is an AI pre-review. It remains separate from this report and from independent reviewer result files. Its Pack decisions were WF01 REVISE, WF02 FAIL, and WF03 REVISE. WF04 PASS covered the questions alone. No post-change human scores were collected.

| Measure | Previous local template | Revised local template |
| --- | --- | --- |
| Distinct hooks across nine posts | 3 | 9 |
| Posts with CTA naming the contact route from the fixture | 0/9 | 9/9 |
| First three plan entries explicitly referencing a saved post and carrying that post's facts | 0/9 | 9/9 |
| WF04 generation | Blocked, missing themes | Blocked, missing themes |

[WF01](samples/WF01.md) uses German copy about office cleaning, email and cleaning days. [WF02](samples/WF02.md) uses retail terminology for notebooks, product questions and the contact form. [WF03](samples/WF03.md) uses course and participant terminology with formal LinkedIn CTAs. [WF04](samples/WF04.md) remains a pre-generation block with two questions. The nine admitted posts are drafts. The comparison uses the same source context and selector on both sides, with offline writing enabled for the revised side. The old WF01 browser export contains deliberate test edits and is kept as historical evidence separately.

Copywriting V2 keeps its existing structured response, assigned-fact check, conservative unsafe-claim checks and accounting. The updated prompt specifies channel, industry terminology and verified contact routes. The adapter rejects recognized unsupported routes and invented contact destinations in CTAs, and the quality check rejects known internal markers. Contact checks are conservative text rules and do not establish semantic factual correctness. V2 tests used authored responses. Live copy quality and editorial effort remain unmeasured. The local default is deterministic and may still repeat a confirmed CTA or a supporting offer. Instagram image suitability remains a separate owner decision. Distinct V2 CTAs still live in their approved post text when they cannot match the shared CTA field in the existing Pack schema.

Approved workspace export writes the exact stored text in each post file. The campaign plan carries version, mode, channels and assigned fact statements. A stored test marker triggers a correction notice in the plan, preserving the original approved body. To remove one from a post, save a new version and review it in the workspace. Existing image disclosures, approval hashes and export eligibility checks remain in force. The separate legacy draft Markdown export retains its existing contract.

Reproduce from the repository root using the deterministic exporter and fixture set:

```sh
node --conditions=react-server --import tsx apps/marketing-saas-api/evals/run-wf-copy.mjs /tmp/wirkfaden-copy-samples
```

Independent German editorial and SME acceptance remain open. Paid pilot and production remain NO-GO.

The regenerated sample files reproduced byte for byte. In the fresh PostgreSQL run, the workspace exported all three approved bodies byte for byte, included a matching CTA in the plan, and rejected export after changes to the company context. Existing regressions rechecked stale hooks and CTAs, eligible approval carry-forward, image review, historical versions, tenant access, and cost reservations. The two browser ZIPs passed CRC and cross-archive equality checks for all three post files. Their SHA-256 values are:

| Browser export | SHA-256 |
| --- | --- |
| Text ZIP | `2657d82af0abf9e4345bfed59fddf628fa0128a049499478b9efedb3d0315080` |
| Campaign ZIP with synthetic image | `1ccb2a315932cabb3ee7e5b13d5bfa9b956147e101fd13fd350054b792e625f7` |

Both downloads are under `/private/tmp/wirkfaden-copy-qa/final/workspace/exports/`. Browser test edits use ordinary German copy, so the fresh exports contain no QA markers.

Changed application modules: `pack.provider.ts`, `pack.contract.ts`, `packs.ts`, `offline-pack-copy.ts`, `copy-contact.ts`, `campaign-tasks.ts`, `copywriting-v2.prompt.ts`, `copywriting-v2.quality.ts`, `copywriting-v2.ts`, and `workspace.ts` in the Marketing API. Regression updates: `wf-copy.test.ts`, `workspace.integration.test.ts`, and the authenticated browser harness. Evaluation fixtures and runner sit in `apps/marketing-saas-api/evals/`. This work adds no migration and does not rewrite stored or previous review material.

The final local Marketing gate passed all 17 stages. Unit and security checks: 318 passed, 0 failed, 107 skipped. PostgreSQL: 138 passed, 0 failed or skipped. Authenticated Chrome: 1,870 checks. PDF browser: 26. Closed registration: 30. Public D2 demo: 271. Marketing API/UI/core types, build, lint (0 errors, 5 existing image warnings), repeated migrations and database verification passed. Browser evidence covers 1440, 1024, 768, 390 and 375 CSS pixels. Exact summary: `/private/tmp/wirkfaden-copy-qa/final/summary.json`.
