# QA-24 · German editorial refinement

The 13 completed rows in the privately supplied `ERGEBNIS-REDAKTION.csv` were read as AI pre-review. The completed file stays outside the reviewer bundles and the prior scorecards remain intact.

| Defect | Source and correction |
| --- | --- |
| Repeated headline and opening | The offline writer derived the headline from the first fact and also printed that fact in the body. It now introduces the offer, enquiry or preparation with an opening that the remaining text answers. V2 instructions address paraphrased repetition and its quality check rejects normalized exact repeats. |
| Repeated or ambiguous contact content | The offline writer previously appended the same shared CTA to every post even when the fact already named the channel. The enquiry post now uses the stated route once as its ending. Offer and preparation posts close with different actions. V2 detects repeated recognized routes within a post. |
| Unfulfilled promises and awkward nominal fragments | The old heading cleanup converted preparation facts into sentence fragments and advertised an instruction without delivering one. Questions or complete introductory phrases now precede the actual information. The V2 prompt distinguishes a short answer from a guide or checklist. |
| Industry and channel | Cleaning, notebooks and course enquiries retain their factual terms. LinkedIn copy uses formal address and Instagram copy uses direct questions. The prompts avoid implying an image or an available link. |
| Campaign language | Day 5 now asks owners to check whether people can reach them via the route named in the post. The first three plan entries retain their numbered posts and source IDs. |
| Internal attribution | Saved post bodies already exported without attribution labels. The old reviewer packet printed them below each post. The new packet has exact plain-text copy per post and separate source sheets. V2 rejects common internal labels in generated copy. |
| Incomplete intake | WF04 stays blocked before generation. The existing questions now ask plainly how people enquire and what information the business needs. |

## Before and after

- WF01: “So fragst du per E-Mail an” plus two additional references to email becomes “Du möchtest eine Anfrage stellen?” with the cleaning offer and a single statement of the email route.
- WF02: “Den Artikelnamen für die Anfrage” becomes “Welchen Artikel meinst du?” followed by the actual preparation detail and the contact form.
- WF03: “Tabellenkalkulationsschulungen für Büroteams” followed by the same offer becomes “Planen Sie eine Schulung für Ihr Team?” followed by the confirmed course offer.

The comparison uses the previous candidate's saved `after` fixtures and this candidate's new `after` fixtures. The generator's own `before` field represents an earlier selector baseline.

| Deterministic check | Previous candidate | QA-24 |
| --- | ---: | ---: |
| Distinct hooks across the nine posts | 9 | 9 |
| Total explicit route mentions across nine posts | 14 | 9 |
| Posts naming the route more than once | 3 | 0 |
| Cases whose three closing paragraphs are distinct | 0/3 | 3/3 |
| First three plan entries linked to their post and facts | 9/9 | 9/9 |
| Day 5 occurrences of “bestätigter Kontaktweg” | 3 | 0 |
| WF04 | Blocked | Blocked |

German naturalness and semantic support still need human judgment. The rule-based writer may use generic questions outside recognized fact patterns. Posts on enquiry and offer may share a source sentence for context. Actual email addresses and links are absent from the supplied facts. Image suitability, audience-specific tone, and the breadth of coverage across SMEs remain open. Existing shared CTA storage still allows only one separately printable suggestion. The other closings remain available in the exact saved text. Live V2 was not evaluated.

## Changed files

Production: `apps/marketing-saas-api/src/offline-pack-copy.ts`, `campaign-tasks.ts`, `sufficiency.ts`, `copywriting-v2.prompt.ts` and `copywriting-v2.quality.ts` in the same directory. Tests: `wf-copy.test.ts`, `copywriting-v2.quality.test.ts`, `sufficiency.test.ts` and `workspace.integration.test.ts` in that directory. Generated samples and reviewer artifacts are under this QA-24 directory.

## Independent human handoff

Send the editor the Redaktion ZIP and the business reviewer the KMU ZIP separately. Each begins with START.md and contains a role-specific rubric, the frozen acceptance criteria, the revised cases, separate attribution, and a blank CSV. The KMU archive includes fresh browser ZIPs for checking download structure. The browser uses synthetic edits, so these archives serve a different task from rating the draft wording. Use separate private copies for returned scorecards and preserve the AI pre-review separately. No invitations were sent.

**GO for independent offline review. Human Acceptance PENDING. Live AI, paid pilot and production NO-GO.**

## Local verification

All 17 stages passed on the existing branch at base `bc263a684d2e83b975780bdec2b5471ec45a0d82` plus the uncommitted candidate. The final run recorded 321 unit/security passes with 108 skipped and 139 PostgreSQL passes with zero skipped. Both had zero failures. Chrome completed 1,870 authenticated checks, 26 PDF checks, 30 closed-access checks and 271 D2 demo checks. Marketing types, build, migrations and integrity passed. Lint had no errors and five existing warnings. The fresh reader ZIPs passed CRC and expected entry checks. Publishable browser bodies matched across both exports. The PostgreSQL regressions continue to verify exact approved bytes, stale and unapproved denials, and approval and version immutability.

The initial unit run exposed old expectations that assumed every post repeated the offer and that the mocked contact post repeated its form CTA. These were updated to check each actual angle and the new guard. The generator reproduced the new samples byte for byte. The tracked patch outside the nine intended code/test files and all 70 other pre-existing untracked files matched the start. The index is empty.

- [Redaktion ZIP](QA24-WIRKFADEN-REDAKTION.zip), 13 blank rows
- [KMU ZIP](QA24-WIRKFADEN-KMU.zip), four blank rows
- [Machine-readable result](TEST-SUMMARY.json)
- [Exact QA-24 inventory](FILES.txt)
