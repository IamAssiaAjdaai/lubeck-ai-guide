# MKT-DEMO-01 — Simple curated landing demo

**PASS for local implementation and automated verification. Human first-time usability remains unmeasured. No commercial-release approval.**

Open **http://127.0.0.1:3198/design/landing-d2**, then **Demo ansehen**. The existing loopback-only server is left running. No account, company selection, model choice, external API or image is needed.

## What changed

The approved D2 photography, hero, colors, outer layout and sections are retained. Only the hidden modal integration in `LandingD2.tsx` changes; it mounts the new isolated `CuratedDemo`. Existing shared `InteractivePack`, Green B, D1, Concept A workspace, API contracts, databases and experimental engines are unchanged.

The demo opens on one ready-made fictional company and Post 1. All three tab labels and their themes are visible immediately. A single primary action leads from editing to review, then to a text-only download. Secondary details contain the original hooks/CTAs, seven-day plan and fictional source context. The field grows with its text to avoid nested text scrolling. Reset explicitly restores all three originals. Switching posts, closing/reopening the modal and continuing after download preserve local edits. A page reload resets this in-memory demo; no browser storage or tenant record is written.

After the download is requested, the exact required conversion copy appears:

> Stell dir das jetzt für dein eigenes Unternehmen vor.
>
> Mit deinen Leistungen, deiner Zielgruppe und deinen eigenen Bildern.

The available actions are **Demo weiter bearbeiten** and a native disclosure of the **current closed pilot status**. No fake company-start, signup, checkout, waitlist, contact or purchase action is introduced. The download acknowledgement says a file was prepared/requested; it does not claim the operating system saved it or anything was published.

## Three supported editorial themes

[Complete German posts and claim/source assessment](EXAMPLE-POSTS.md).

| Post | Theme | Factual company claim source | Invitation |
|---|---|---|---|
| 1 | Service explanation | Büroreinigung für Unternehmen in Düsseldorf | Frag nach Büroreinigung für dein Unternehmen. |
| 2 | Regular cleaning | Regelmäßige Unterhaltsreinigung für Büroräume | Sprich deinen Bedarf an regelmäßiger Unterhaltsreinigung an. |
| 3 | Personal initial conversation | Möglichkeit, ein persönliches Erstgespräch anzufragen | Frag ein persönliches Erstgespräch an. |

Glanz Büroservice, Düsseldorf, is fully fictional. These statements are owner-confirmed **only for the fictional demo**, not externally verified real-business claims. Every original factual sentence has an explicit source ID. Preparation questions and invitations are editorial suggestions, not new capability or outcome promises. No certifications, experience, pricing, guarantees, staff size, reviews or performance claims are added. LinkedIn is the example channel. No synthetic photo is needed or presented as evidence of this fictional business.

The posts are **human-authored curated fixtures**, not live model responses. Ten tests protect this finite authored sample; neither exact fixture equality nor lexical sentinels are a semantic truth guarantee. Arbitrary user edits are not automatically fact-checked and require renewed human review. This demonstrates a curated example, **not validation of the production three-theme gate, v2 engine, model quality, quotas, unit economics or market demand**.

## Review and export integrity

The new browser-only fixture conforms to the existing `Pack` shape and reuses the unchanged v1 `packMarkdown` serializer and existing browser download helper. It does not pass original prose through the v1 provider selector or change its template limitations.

Every content edit increments the local version and invalidates review. Reset also increments the version and clears approval. Review stores the exact serialized Pack, version and immutable Markdown string. Export checks both version and exact content equality, then downloads that stored string. Empty/oversized/invalid edits and missing, stale or tampered review bindings fail closed. No trimming or normalization silently changes the reviewed post text. Repeated downloads of the same reviewed version return the same string. The file clearly labels the curated fiction and origin references; manual edits are explicitly not certified by those references.

[Actual reviewed Markdown export from the browser test](qa/reviewed-export.md). It contains visible synthetic test edits, including a literal HTML-like string to verify that the UI treats it as text and makes no image/network request. The original unedited posts are separately available in [EXAMPLE-POSTS.md](EXAMPLE-POSTS.md).

## Actual screenshots

| Width | Initial editable demo | Review | Download action | After-demo conversion | Retained D2 landing |
|---|---|---|---|---|---|
| 1440 | [Edit](qa/edit-1440.png) | [Review](qa/review-1440.png) | [Action](qa/review-action-1440.png) | [After](qa/after-demo-1440.png) | [Landing](qa/landing-unchanged-1440.png) |
| 1024 | [Edit](qa/edit-1024.png) | [Review](qa/review-1024.png) | [Action](qa/review-action-1024.png) | [After](qa/after-demo-1024.png) | [Landing](qa/landing-unchanged-1024.png) |
| 768 | [Edit](qa/edit-768.png) | [Review](qa/review-768.png) | [Action](qa/review-action-768.png) | [After](qa/after-demo-768.png) | [Landing](qa/landing-unchanged-768.png) |
| 390 | [Edit](qa/edit-390.png) | [Review](qa/review-390.png) | [Action](qa/review-action-390.png) | [After](qa/after-demo-390.png) | [Landing](qa/landing-unchanged-390.png) |
| 375 | [Edit](qa/edit-375.png) | [Review](qa/review-375.png) | [Action](qa/review-action-375.png) | [After](qa/after-demo-375.png) | [Landing](qa/landing-unchanged-375.png) |

Historical before-demo screenshots remain untouched in `docs/design/marketing-saas/landing-d2/qa/demo-*.png`. New baseline captures are in `qa/baseline/`. **Final full-page D2 images have identical dimensions and raw pixels to the before captures at all five widths (RMS difference 0).** The harness records exact equality and a strict small raster tolerance for reproducibility; the final results are exact matches, not merely tolerance passes. [Recorded comparison and browser results](qa/RESULTS.json).

## Verification actually run

- **10 new offline unit tests PASS**: exact fictional context, distinct supported themes/hooks/CTAs, finite-fixture unsupported-claim sentinels, source membership, seven manual suggestions, visitor/reset isolation, exact text preservation, immutable review/version/export, tampering, repeat export, empty/oversized edits and execution with network methods forbidden.
- **Full unit suite: 1,625 passed / 161 skipped**, 241 files passed / 22 skipped. The 1,615 baseline passing tests are preserved plus ten new tests. Skipped database integrations are not counted as passing. This is the isolated #420-based suite, not a rerun or reconciliation of another worktree's uncommitted Creative integration suite.
- **276 browser assertions PASS**, real local Chrome in headless mode at **1440/1024/768/390/375px**. Includes retained page/FAQ/mobile navigation, one-click useful demo, three initially visible themed tabs, no inner text scrolling, keyboard arrows/Home/End, editable state across close/reopen and tabs, reset, secondary details, empty-text block, literal markup safety, review focus, exact preview, stale approval invalidation, reachable download, exact exported text, honest conversion, pilot-status action and continuation.
- **Zero automated axe WCAG 2 A/AA and 2.1 AA violations** in tested landing/edit/review/after-demo states at all widths. Incomplete/manual categories retained in `qa/*-axe-*.json`. Native modal Escape and return focus tested. This is not a full WCAG or screen-reader certification.
- **Five default-off checks PASS**; explicit server flag still required. API unavailable; enable-looking query string cannot activate the preview; ordinary frontend entry stays disabled. [Evidence](qa/DEFAULT-OFF.json).
- Browser JavaScript errors **0**; attempted external browser requests **0**; application API requests **0**; localStorage/sessionStorage writes **0**.
- Marketing and repository TypeScript **PASS**. Changed D2 source lint **0 errors / warnings**; repository lint **0 errors / eight pre-existing warnings**.
- D2 Vite build **PASS**; original Marketing Vite build **PASS**; diff and new-source whitespace checks **PASS**.
- DB generation/migration, PostgreSQL integration and authenticated tenant journeys **not rerun**: no backend, schema or authenticated workflow change. No production/CITYWALK DB operation was needed or performed. Root CITYWALK Next.js build was not repeated; its unrelated guarded Google Fonts limitation is documented in the earlier D1 report. Both relevant Marketing builds were run here.
- No live AI, built-in image generation, paid-provider call, credentials, email, real customer data or spending in this sprint. Existing approved synthetic photographs remain byte-identical and no image-generation control was added.

[Machine-readable verification](qa/VERIFICATION.json).

## First-time usability: what remains unknown

[Blank German first-time usability protocol](FIRST-TIME-USABILITY.md). Human participants: **0**. No times or scores fabricated.

| Owner question | Direct automated evidence | Human result |
|---|---|---|
| Understand offer within five seconds? | Approved offer/hero unchanged; demo CTA above fold | UNMEASURED |
| Open demo without coaching? | One click opens populated content; no intermediate screen | UNMEASURED |
| Recognize three different posts? | Three visible named tabs and distinct bodies/hooks/CTAs | UNMEASURED |
| Edit and download without technical instructions? | Complete edit → review → file journey passes | UNMEASURED; Markdown familiarity may be a hurdle |
| Understand examples are fictional? | Visible label, source disclosure and export warnings | UNMEASURED |
| Distinguish current vs planned features? | Existing mock/live-provider/video disclosures preserved; no video control | UNMEASURED |

No conversion improvement, five-second comprehension rate, German-copy approval or human usability success is claimed. Real-device keyboard/download and assistive-technology testing remain outstanding. No external participant contact occurred.

## Preservation, revision and exact files

Branch remains `codex/mkt-landing-d-artistic-clarity`; HEAD remains `4810ce7986bed93dc8b37ce83c299cb66650db2f`. Read-only GitHub preflight confirmed #420 remains Draft/open/unmerged on that SHA. No staging, commits, pushes, merges or deployment.

Before editing, all **171 existing uncommitted landing files** were inventoried and archived. **170 remain byte-identical; the only modified existing file is `apps/marketing-saas/src/marketing/direction-d2/LandingD2.tsx`**, with its original preserved. All **713 inventoried Creative files** and **117 protected Human Review files** retain their original hashes. Original D2 styles/assets, historical QA, D1/Green B, shared Pack components, provider/API/schema sources and Concept A workspace remain unchanged. No reviewer results, identities or coordinator materials were copied into this report.

A durable private archive and hash inventories are outside the checkout at `/Users/assia/.codex/worktrees/marketing-landing-d/.preservation/mkt-demo-01/`. They are not distributable QA bundles or Git additions. [Preservation summary](qa/PRESERVATION.json) · [Small modal-only integration patch](MODAL-INTEGRATION.patch).

New source files:

- `apps/marketing-saas/src/marketing/direction-d2/CuratedDemo.tsx`
- `apps/marketing-saas/src/marketing/direction-d2/curated-demo.css`
- `apps/marketing-saas/src/marketing/direction-d2/demo01.data.ts`
- `apps/marketing-saas/src/marketing/direction-d2/demo01.model.ts`
- `apps/marketing-saas/src/marketing/direction-d2/demo01.test.ts`
- `scripts/marketing-demo-01-browser.mjs`
- `scripts/marketing-demo-01-default-off.mjs`
- This new report/protocol/posts and `qa/` evidence

[Exact task delta and SHA-256 inventory](FILES.json). Old reports and scripts are preserved as historical evidence, not rewritten to fit the new modal.

## Reproduce and next action

From `/Users/assia/.codex/worktrees/marketing-landing-d/lubeck-ai-guide`:

```bash
env -i PATH="$PATH" HOME="$HOME" MARKETING_LANDING_D2_PREVIEW=1 node node_modules/vite/bin/vite.js --config apps/marketing-saas/vite.landing-d2.config.ts
```

The already-running preview is left accessible. Stop only that foreground process with Ctrl+C when finished. No API proxy or provider environment is required.

```bash
node node_modules/vitest/vitest.mjs run apps/marketing-saas/src/marketing/direction-d2/demo01.test.ts
node scripts/marketing-demo-01-browser.mjs
node scripts/marketing-demo-01-default-off.mjs
```

The browser regression reads its saved synthetic landing baseline from this report's `qa/baseline/`, not a temporary file. Default-off tests use ports 3200/3201 and stop only their temporary servers. No historical evidence is overwritten.

**GO for local owner review and a separately conducted first-time usability session. NO-GO for commit/push/deploy, commercial onboarding, public pilot or claims about engine quality.** No real-provider integration or production three-theme validation is introduced.

CITYWALK Mobile Core/iOS/Android, Public Web and Admin: not applicable / untouched. Marketing demo: local implementation verified. Native-device, deployed and commercial readiness are not implied.
