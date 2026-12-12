# MKT-LANDING-D2 — Photorealistic Editorial Landing

**Implemented and verified locally. Ready for owner visual review; not approved for replacing Green B or for public release.**

Open **http://127.0.0.1:3198/design/landing-d2**. D2 is left running on loopback only.

Compare preserved **D1** at http://127.0.0.1:3188/design/landing-d and **Green B** at http://127.0.0.1:3198/. D2 uses a separate HTML entry, stylesheet and default-off preview config; existing routes/source are not replaced.

Branch: `codex/mkt-landing-d-artistic-clarity`. Unchanged HEAD/base: `4810ce7986bed93dc8b37ce83c299cb66650db2f`. Targeted GitHub preflight confirmed Draft #420 remains open/unmerged at this exact SHA. All work remains uncommitted.

## Result

D2 follows the actual locally inspected owner reference, `/Users/assia/Downloads/Growly_ Sichtbarkeit für lokale Unternehmen.png`: photographic florist hero, forest/lime/lilac layering, floating post and deliverables cards, three-step process, four feature tiles, six photographic categories and dark botanical closing band. It is an implementation of this direction, not a substitute illustration study. The new portrait and scenes are original synthetic photorealistic assets; no third-party screenshot artwork or customer portraits were copied.

HTML/CSS implements all overlaid words, icons, cards, buttons and disclosure labels. The photographs contain no deliberately baked-in UI. The existing configurable Marketing Workspace name remains provisional; Growly is not adopted as the product name. The supplied reference was inspected as a reference, not as evidence for its ratings, customer claims or functionality.

## Assets and rights

**All 11 requested assets delivered.** [Visual contact sheet](ASSET-CONTACT-SHEET.png) · [Exact paths and dimensions](ASSETS.md) · [Source paths, original/output hashes, complete prompts and approval status](ASSETS.json).

Local directory: `apps/marketing-saas/public/landing-d2/`, optimized WebP images, approximately 1.1 MB combined. The original generated files also remain in the Codex image folder, not solely temporary storage. The asset inventory records exact dimensions rather than assumed tool sizes.

**Method:** the built-in `image_gen` tool, one original request per asset, eleven outputs. No OpenAI API/CLI runner, API key, credential provisioning or application-provider activation was used. This is AI image creation for design assets; it must not be described as “zero AI generation.” Application provider calls/spend remained zero. No statement about free/unlimited account image-tool usage or an invoice audit is made.

Every image is synthetic and for illustration only. No real customers, premises, staff, service results or endorsements are represented. The page explicitly discloses this, including its FAQ. No downloaded stock license or real-person model release is asserted. Publication rights, applicable account terms, possible generative artifacts and final crops need owner review before public use. Assets are proposed for local review, not marked as owner-approved. **No missing source assets or additional reference files are required from the owner.**

## Section-by-section visual comparison

Each link is an actual browser capture. “Before” means preserved D1; “After” means D2. The approved owner image itself remains in Downloads and was not copied into distributable repository artifacts.

| Section | 1440px before → after | 390px before → after | Observed D2 change against owner reference |
|---|---|---|---|
| Header | [D1](qa/d1-header-1440.png) → [D2](qa/header-1440.png) | [D1](qa/d1-header-390.png) → [D2](qa/header-390.png) | Light header, simpler links and demo action. Existing temporary identity retained |
| Hero | [D1](qa/d1-hero-1440.png) → [D2](qa/hero-1440.png) | [D1](qa/d1-hero-390.png) → [D2](qa/hero-390.png) | Photographic florist replaces vector; exact headline and support copy; separate live HTML cards |
| Benefit strip | [D1](qa/d1-benefits-1440.png) → [D2](qa/benefits-1440.png) | [D1](qa/d1-benefits-390.png) → [D2](qa/benefits-390.png) | Three concise principles, circular vector-icon treatments |
| Three steps | [D1](qa/d1-workflow-1440.png) → [D2](qa/workflow-1440.png) | [D1](qa/d1-workflow-390.png) → [D2](qa/workflow-390.png) | Required headline, three numbered cards, factual review retained |
| Features | [D1](qa/d1-features-1440.png) → [D2](qa/features-1440.png) | [D1](qa/d1-features-390.png) → [D2](qa/features-390.png) | Four equal-purpose tiles with floral imagery and explicit planned-video poster |
| Categories | [D1](qa/d1-categories-1440.png) → [D2](qa/categories-1440.png) | [D1](qa/d1-categories-390.png) → [D2](qa/categories-390.png) | Six photographic category cards, consistent crops, synthetic disclosure |
| FAQ | [D1](qa/d1-faq-1440.png) → [D2](qa/faq-1440.png) | [D1](qa/d1-faq-390.png) → [D2](qa/faq-390.png) | Honest answers on local mocks, AI-created design images, closed pilot and planned video |
| Closing | [D1](qa/d1-closing-1440.png) → [D2](qa/closing-1440.png) | [D1](qa/d1-closing-390.png) → [D2](qa/closing-390.png) | Required headline over dark botanical photograph, functioning demo action |
| Footer | [D1](qa/d1-footer-1440.png) → [D2](qa/footer-1440.png) | [D1](qa/d1-footer-390.png) → [D2](qa/footer-390.png) | Verified legal-status links, comparison links and explicit closed-pilot status |

The reference's unverified customer-avatar row, performance-chart implication, active “Jetzt starten,” nonfunctional language selector, purchasable pricing and unavailable contact CTA are intentionally omitted. Deliverable icons describe the real fixed demo instead of invented performance data. FAQ is included because the brief requests functional FAQ navigation/testing. These are accuracy/usability choices, not claims of pixel-identical reproduction. Portrait, subject identity and photographs are original rather than copies.

## Responsive evidence

| Width | Complete viewport | Full page | Working demo |
|---|---|---|---|
| 1440 | [Viewport](qa/viewport-1440.png) | [Full](qa/full-1440.png) | [Demo](qa/demo-1440.png) |
| 1024 | [Viewport](qa/viewport-1024.png) | [Full](qa/full-1024.png) | [Demo](qa/demo-1024.png) |
| 768 | [Viewport](qa/viewport-768.png) | [Full](qa/full-768.png) | [Demo](qa/demo-768.png) |
| 390 | [Viewport](qa/viewport-390.png) | [Full](qa/full-390.png) | [Demo](qa/demo-390.png) |
| 375 | [Viewport](qa/viewport-375.png) | [Full](qa/full-375.png) | [Demo](qa/demo-375.png) |

Every individual section is also captured at all five widths. Desktop uses a 1280px maximum / 12-column grid with 5/7 hero columns; text precedes the photographic composition on mobile. Feature tiles become two columns on tablet and one on small phones; categories become three/two columns. D2 tokens are restricted to this entry: Warm White `#F9F8F3`, white surface, Primary `#0F4B3A`, Deep Forest `#143F35`, Text `#1D231F`, Muted `#5F6963`, Border `#E7E7E0`, Light Green `#D9F0A8`, Sage `#DDE8D5`, Lavender `#DDD0F6`, Yellow `#F4E7B8`. Selected text on lavender is darker for contrast. Existing local Fraunces/Manrope fonts are reused.

## Functionality and product truth

All primary CTAs open the real existing deterministic `InteractivePack` in an accessible native dialog. The same browser-safe v1 assembler and Markdown exporter are reused. Users can switch three posts, edit text/hooks/CTA, view seven days, review the current demo draft and download a fictional Markdown file. An edit invalidates demo review. [Actual test export](qa/example-export.md). The anonymous demo is ephemeral and does not pretend to provide authenticated persisted history or production authorization.

The separate real product's Brand Kit/media/mock workflows remain intact; D2 does not implement a second engine or backend. No real image transport is enabled. Planned video is a static poster with a Video icon and “In Planung,” not a working play/generation control. No public signup, lead form, real contact action, pricing purchase, payment or social publishing. [Full German rendered copy](COPY-DE.md).

## Exact verification performed

- **124 browser checks PASS**, Chrome headless, all five widths: image decode/loading, no overflow, hero CTA visible in initial viewport, exact feature/category counts, skip-link focus, mobile menu and Escape, FAQ, category selection, modal initial/returned focus and Escape, demo no-overflow, editing, review-required download, edit-invalidated review and keyboard Pack tabs. [Results](qa/RESULTS.json).
- **Zero automated axe WCAG 2 A/AA and 2.1 AA violations** on page and dialog states at five widths. Manual/incomplete categories retained in `qa/axe-*.json` and `qa/demo-axe-*.json`. Contrast issues found during iteration were corrected, not suppressed. No claim of comprehensive WCAG compliance or screen-reader certification.
- **Five default-off checks PASS**: dedicated route, direct HTML and enable-looking query string stay 404 without the server flag; API stays unavailable; ordinary Marketing Vite server renders only the disabled notice. [Default-off evidence](qa/DEFAULT-OFF.json).
- **Full unit suite: 1,615 passed / 161 skipped; 240 files passed / 22 skipped.** This is the isolated #420-based suite, not a claim that the separate uncommitted Creative integration suite was rerun. No skipped DB integration is counted as passing.
- Marketing and repository TypeScript **PASS**. Existing local Next-generated route types are available from the earlier D1 validation; no CITYWALK source change.
- Changed D2 source/config lint **PASS: zero errors / warnings**. Repository lint **PASS: zero errors / eight pre-existing warnings**.
- D2 Vite build **PASS**; unchanged original Marketing Vite build **PASS**.
- Application API requests **0**, external browser requests **0**, browser JavaScript errors **0**. Eleven separate native-tool design-image requests are disclosed above and are not included in “application API requests.”
- Diff/new-file whitespace, secret-pattern inspection and preservation hash comparison **PASS**. [Verification record](qa/VERIFICATION.json) · [Preservation counts](qa/PRESERVATION.json).
- No backend/schema/DB change: database generation/migration, PostgreSQL integration and the authenticated journey were **not run** for this static isolated landing entry. No production/CITYWALK DB operation was appropriate. Prior evidence remains preserved, not presented as fresh verification.
- Root CITYWALK Next.js build **not rerun**: the prior D1 attempt is documented as blocked by the outbound network guard on Google Fonts. This task ran both relevant Marketing builds instead. No CITYWALK font/config changes or infrastructure workaround were made. No Preview/deployment CI or native-device testing is claimed.

## Preservation and exact change boundary

All **51 existing D1 files**, **713 inventoried Creative files** and **117 protected Human Review files** retain their original hashes. No coordinator key, scorecard, reviewer identity or Human Review file is copied into D2. Original Green B/Concept A/backend/API contracts and test evidence are unchanged. HEAD is still `4810ce7986bed93dc8b37ce83c299cb66650db2f`; no staged files.

Only these new source groups are added:

- `apps/marketing-saas/landing-d2.html`
- `apps/marketing-saas/vite.landing-d2.config.ts`
- `apps/marketing-saas/src/marketing/direction-d2/{main.tsx,LandingD2.tsx,landing-d2.css}`
- Eleven final images under `apps/marketing-saas/public/landing-d2/`
- `scripts/marketing-landing-d2-browser.mjs` and `scripts/marketing-landing-d2-default-off.mjs`
- This `docs/design/marketing-saas/landing-d2/` report, asset inventory and actual evidence

[Exact new-file inventory and SHA-256](FILES.json). No dependency/lockfile, existing landing entry, existing workspace stylesheet, schema or migration changes. No Git staging, commit, push, merge, deployment, email, customer data, paid API/CLI calls, credential activation or live product-provider generation.

## Local startup and reproduction

From `/Users/assia/.codex/worktrees/marketing-landing-d/lubeck-ai-guide`:

```bash
env -i PATH="$PATH" HOME="$HOME" MARKETING_LANDING_D2_PREVIEW=1 node node_modules/vite/bin/vite.js --config apps/marketing-saas/vite.landing-d2.config.ts
```

Server binds only `127.0.0.1:3198`, has no API proxy and denies `/api/`. Client entry additionally requires the compile-time flag and loopback host. D1's server/config stays unchanged at port 3188. D2 is left running for owner testing; stop its foreground process with Ctrl+C when finished.

```bash
node scripts/marketing-landing-d2-browser.mjs
node scripts/marketing-landing-d2-default-off.mjs
node node_modules/typescript/bin/tsc --noEmit -p apps/marketing-saas/tsconfig.json
MARKETING_LANDING_D2_PREVIEW=1 node node_modules/vite/bin/vite.js build --config apps/marketing-saas/vite.landing-d2.config.ts
```

D1 must be running for the comparison capture; default-off tests temporarily use ports 3200/3201 and stop their own servers. No provider credentials needed. The app's live transport and providers remain disabled.

## Readiness and known limitations

**GO for owner local visual review only. NO-GO for replacement, public pilot or commercial release.** Owner approval is still needed for D2's composition, photographic assets and mobile crops. The reference was inspected and compared visually; this is not a pixel-fidelity or conversion-lift measurement. No real-device, assistive-technology, human editorial, market-demand or legal-rights acceptance has been fabricated. Possible generative image artifacts need final owner review. Human fact confirmation and current text templates remain product limitations, not problems solved by this landing.

No additional source reference is missing. Public operator/legal details, final brand name, pricing, real-provider quality/cost validation and release approval remain separate gates. Do not deploy or replace the accepted landing without explicit new authorization.

CITYWALK Mobile Core/iOS/Android, Public Web and Admin: **not applicable / untouched**. Marketing acquisition preview: implemented locally. No native-device or production acceptance implied.
