# First campaign · local browser evidence

Base `bc263a684d2e83b975780bdec2b5471ec45a0d82` plus the existing local Wirkfaden changes. First company creation accepts a website on the same form. The server's existing vetted import extracts unconfirmed candidates. If import fails, the created company remains available and manual entry opens immediately. Manual save keeps the previously stored website rather than adopting a failed URL. Confirmation still goes through the existing fact revision and strategy checks.

The strategy shows the channel's current tone. The Brand Kit remains optional in the existing workspace and image work stays outside the first preview. Post actions provide an explicit edit focus and a way to defer review. The existing per-post approval remains the keep action. Deferring review leaves that post unapproved and export unavailable.

Timed Chrome scenarios on fresh isolated PostgreSQL. Nordstich extracts three website statements on desktop. Fensterklar falls back to manual entry on mobile after the HTTPS loopback URL is rejected by input policy. Radpunkt imports one candidate and blocks before generation. Both admitted scenarios produced distinct German drafts, with provenance for imported facts, and exact approved text in their ZIP. Assertions cover observed strings and the saved references rather than complete semantic correctness. The same offline selector remains in use. The Copywriting V2 adapter, image workflow and approval architecture remain available under their existing gates. No live Copywriting V2 output is claimed.

The measured clock starts with the first registration field and ends at the preview heading. Content and the three-post shape are checked immediately after. The following interval includes those browser checks and screenshots, then explicit per-post approvals and completed ZIP download. Actors and the local mail handoff were scripted. This measures the application path, while real reading time, external mail latency, failure recovery and independent acceptance remain open.

| Case | First input to preview | After preview through ZIP |
| --- | ---: | ---: |
| Nordstich | 1.775 s | 1.447 s |
| Fensterklar | 1.670 s | 0.927 s |
| Median of two completed runs | 1.722 s | 1.187 s |
| Radpunkt | Blocked in 1.274 s | Not applicable |

Quality notes: the two plans cover different offer, contact and preparation facts. Copy contains generic offer openings and can repeat the offer across posts. Contact routes are present without invented addresses. The website success uses fixture HTML handled by the real extractor. Production website network performance and independent human completion within five minutes remain unmeasured. A user-configurable, applied writing style was not introduced in this slice. Channel tone and the existing Brand Kit are available.

[Timing data](TIMINGS.json) · [Independent tester script](USABILITY-TEST-DE.md)

Canonical regression passed all 18 local stages. Unit/security passed 321 with 108 skipped, PostgreSQL passed 139 with none skipped, and neither recorded failures. Authenticated journeys passed 1,915 and 1,926 checks, PDF 26, closed registration 30 and D2 demo 271. Typechecks, build, migrations and integrity passed. Lint recorded zero errors and five existing warnings. The two timed ZIP exports were compared separately with the six displayed post bodies and were byte-identical.

Changed runtime files: `PilotApp.tsx`, `PackWorkspace.tsx`, `demo-website.ts`, `server.ts`, and `sufficiency.ts`. Added `scripts/marketing-first-campaign-browser.mjs` and the four files in this report directory. The 115 original untracked files and all unrelated tracked patches matched preflight. Tests used only newly isolated databases. Earlier tester infrastructure remains separate.
