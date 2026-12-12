# MKT-LANDING-D — Artistic Clarity

**Local concept implemented; ready for owner visual review. Existing Green B landing and Concept A workspace are preserved. This is not launch or replacement approval.**

## Open and compare

- Direction D: http://127.0.0.1:3188/design/landing-d
- Original Green B on the same isolated host: http://127.0.0.1:3188/
- [Art-direction board](ART-DIRECTION-BOARD.png) · [Editable board source](ART-DIRECTION-BOARD.html)
- [Complete German copy](COPY-DE.md) · [Exact file inventory](FILES.json)

Dedicated branch: `codex/mkt-landing-d-artistic-clarity`. Base/unchanged HEAD: `4810ce7986bed93dc8b37ce83c299cb66650db2f` (Draft #420). No commit or push. The isolated worktree does not consolidate or copy the unfinished Creative backend. Its screenshots show the actual refined Concept A workspace captured in the separate Creative worktree, using exclusively synthetic data. The authenticated service is separate and was not relaunched for this concept.

GitHub preflight: Draft #420 remains open/unmerged on that exact SHA. Draft #415 remains open/unmerged at `684aa76ff871e4b0f825aa053849ad2c70a86860`. Current owner Direction D instructions explicitly permit an isolated alternative while retaining the accepted landing.

## Design and originality

The supplied reference visibly combines an editorial serif headline, split hero, botanical portrait composition, small product cards, light color fields, three process steps and an industry strip. Its mobile behavior cannot be inferred from the static image; ours was designed and rendered separately. The named Cortexa/Zylo/Orelloo directions were supplied as written art direction, not complete assets or inspected sites.

Direction D uses an **original code-native vector illustration** of a fictional atelier owner. It is not the reference photograph, an AI-generated image or documentary proof of a real business. No third-party artwork, ratings, customer portraits, customer logos or performance claims were reused. Product screenshots are actual local synthetic-data captures, not fabricated dashboards. Existing locally hosted Fraunces/Manrope assets and licenses are reused.

The distinctive composition pairs a quiet forest/sand portrait with an asymmetric paper edge, botanical stems, a small fictional post and a lime review note. Headline and CTA precede the illustration on mobile. Layout alternates editorial white space, three purpose-specific feature tiles, a real product view, a selectable industry story, an editable Pack, unboxed benefits, a lilac pilot-status band and a forest final CTA.

| Landing-only token | Value / use |
|---|---|
| Deep Forest | `#173D35` — primary action and editorial accent |
| Warm White | `#F8F9F4` — page |
| Fresh Lime | `#C9F18D` — selective emphasis |
| Soft Violet | `#DCD0FF` — image/creative story |
| Sand | `#F6DDBB` — plan and illustration |
| Ink | `#17191A` — body/headline |
| Typography | Fraunces editorial; Manrope UI/body |
| Geometry | 1280px max, 56–80px outer desktop gutters; 20–24px mobile; 18–28px selected panel corners; approximately 104px desktop/65px mobile section rhythm |

Workspace tokens and source files are unchanged. No final commercial name is adopted: the existing configurable “Marketing Workspace” identity remains explicitly provisional.

## Section architecture and component map

| Sequence | Visitor question / implementation |
|---|---|
| 1. Header | Simple anchor navigation, demo action, accessible mobile disclosure navigation |
| 2. Hero | Required German headline/support copy, original illustration, one demo CTA |
| 3. Trust principles | Confirmed facts, human control, manual export — no invented social proof |
| 4. Three-step workflow | Introduce company → prepare drafts → review/download |
| 5. Capabilities | Texts, Brand Kit/media, seven-day plan; video explicitly planned |
| 6. Product showcase | Three selectable real product views; responsive desktop/mobile screenshots |
| 7. Industries | Four synthetic sector contexts and editable-selection story |
| 8. Synthetic example/demo | Existing `InteractivePack`, `PackSectionNav`, `samplePack`, assembler and Markdown exporter; no provider call |
| 9. Benefits | Confirmed source information, personal editing, intentional publishing |
| 10. Pilot state | Closed pilot; demo only; no registration, waiting list, collection or checkout |
| 11. FAQ | Nine German answers including availability, synthetic content, privacy limits, cost hypotheses and video |
| 12. Final CTA | Return to the same functioning offline demo |
| 13. Footer | Temporary identity, retained Green B comparison, existing gated legal-status route |

New implementation is confined to `DirectionD.tsx`, `direction-d.css`, an independent entry HTML/TSX, local assets and `vite.landing-d.config.ts`. It reuses existing product identity, fonts and deterministic Pack components. No dependency, backend, auth, tenant, quota, review/persistence or database contract changes.

## Screenshots and comparison

| Width | Direction D hero | Complete page | Readable product detail | Editable demo |
|---|---|---|---|---|
| 1440 | [Hero](qa/hero-1440.png) | [Full](qa/landing-1440.png) | [Product](qa/product-1440.png) | [Demo](qa/demo-1440.png) |
| 1024 | [Hero](qa/hero-1024.png) | [Full](qa/landing-1024.png) | [Product](qa/product-1024.png) | [Demo](qa/demo-1024.png) |
| 768 | [Hero](qa/hero-768.png) | [Full](qa/landing-768.png) | [Product](qa/product-768.png) | [Demo](qa/demo-768.png) |
| 390 | [Hero](qa/hero-390.png) | [Full](qa/landing-390.png) | [Product](qa/product-390.png) | [Demo](qa/demo-390.png) |
| 375 | [Hero](qa/hero-375.png) | [Full](qa/landing-375.png) | [Product](qa/product-375.png) | [Demo](qa/demo-375.png) |

Retained [Green B hero](qa/green-b-hero-1440.png) / [complete Green B](qa/green-b-full-1440.png).

| Criterion | Retained Green B | Direction D assessment |
|---|---|---|
| Visual impact | Product-first green editorial identity | More human, illustrated hero and stronger warm/lilac section contrast; owner preference remains unmeasured |
| Product clarity | Immediately interactive Pack in hero | Simpler opening story; interactive Pack lower on page, one-click demo anchors. This is a deliberate tradeoff, not measured conversion improvement |
| Trust | Detailed fact/provenance/review explanation | Concise principles plus accurate feature labels, real local product views and a clear closed-pilot state |
| Accessibility | Original source preserved | Automated checks pass at five widths; skip link, menu Escape, focus and Pack keyboard tabs exercised. No screen-reader certification |
| Responsive usability | Existing accepted layout retained | CTA before art; stacked sections; mobile product captures and 16px demo fields. Real-device usability still unverified |
| Capability accuracy | Existing landing reflects earlier text-MVP scope | Adds current local Brand Kit/mock-image boundaries; real generation, video, billing and public access remain unavailable |

## Exact verification

- **93 browser assertions PASS**, Chrome headless, 1440/1024/768/390/375px. Includes no overflow, early hero CTA, loaded local assets, skip-link/main focus, menu open/Escape/close, screenshot and industry selectors, FAQ, Pack keyboard navigation, editing, review-required Markdown download and edit-invalidated approval. [Results](qa/RESULTS.json), [actual fictional export](qa/example-export.md).
- **Zero automated axe WCAG 2 A/AA and 2.1 AA violations** in tested complete-page states at five widths. Incomplete/manual categories retained in `qa/axe-*.json`. This is not a claim of full WCAG compliance.
- **Four default-off checks PASS**: both concept URL variants return 404 without the flag; API unavailable; ordinary Vite entry cannot activate the concept. [Evidence](qa/DEFAULT-OFF.json).
- **1,615 full unit tests passed / 161 skipped**, 240 files passed / 22 skipped, on this isolated #420-based checkout. The skipped integration tests were not counted as passed. This is not a rerun of the separate uncommitted Creative suite.
- Marketing TypeScript **PASS**. Repository TypeScript **PASS** after documented `next typegen` generated missing local route helpers; no CITYWALK source changes.
- Changed-source lint **PASS, zero warnings/errors**. Repository lint **PASS, zero errors / eight pre-existing warnings**.
- Direction D Vite production compilation **PASS**; original Marketing Vite build **PASS**. These builds do not authorize public delivery.
- Root Next.js webpack build **BLOCKED** by outbound guard denying Google Fonts (`Geist`, `Geist Mono`). Synthetic-only build environment, no real database or secrets. Default Turbopack not attempted because of the inherited external node_modules symlink limitation. No CITYWALK fonts/config changed to force this unrelated gate.
- Database generate/migrate/verify and authenticated database journeys **not run**: this is a separate static/local design entry with zero API requests and no schema/backend changes; no production or CITYWALK database operations are justified. Previous Creative evidence is preserved, not claimed as freshly executed here.
- Browser API requests **0**; attempted external browser requests **0**; browser JavaScript errors **0**. Provider activation/calls/spend **0**.
- `git diff --check` and new-file whitespace/security inspection **PASS**. [Machine-readable verification summary](qa/VERIFICATION.json).

## Preservation and safety

[Hash verification](qa/PRESERVATION.json): all **713** inventoried pre-existing Creative dirty files and **117** protected Human Review files unchanged, zero missing/hash mismatches. All 15 pre-existing marketing/brand source files also match the source worktree byte-for-byte. No coordinator/reviewer material was copied into this branch. The two manifests containing file-level private inventory remain outside the repository; only counts/results are distributed.

Only new concept source/assets, executable QA scripts and public-safe design evidence are in this diff. No `.env`, credentials, real customers, reviewer identities, private keys, coordinator packets or scorecards are added. No staging, commits, pushes, merges, deployment, emails, billing, public pilot or live generation.

## Reproduce locally

From `/Users/assia/.codex/worktrees/marketing-landing-d/lubeck-ai-guide`:

```bash
env -i PATH="$PATH" HOME="$HOME" MARKETING_LANDING_D_PREVIEW=1 node node_modules/vite/bin/vite.js --config apps/marketing-saas/vite.landing-d.config.ts
```

Only loopback `127.0.0.1:3188` is bound. No API proxy exists. Without the flag, the concept returns 404; the client entry also fails closed on ordinary servers or non-loopback hosts. The normal Marketing entry/build does not import this concept. The dedicated preview is left running; stop that foreground command with Ctrl+C when finished. Do not deploy the concept build.

With the local preview running and ports 3189/3190 free:

```bash
node scripts/marketing-landing-d-browser.mjs
node scripts/marketing-landing-d-default-off.mjs
node node_modules/typescript/bin/tsc --noEmit -p apps/marketing-saas/tsconfig.json
MARKETING_LANDING_D_PREVIEW=1 node node_modules/vite/bin/vite.js build --config apps/marketing-saas/vite.landing-d.config.ts
```

## Owner review and readiness

**GO for isolated visual review only. NO-GO for replacing Green B or public release.** Review the illustration versus a separately commissioned photographic asset, the hero's clarity within five seconds, the below-fold Pack tradeoff, mobile readability and whether this tone fits the intended service businesses. No human comprehension test, conversion lift or human editorial score has been fabricated.

Replacement/integration needs separate owner approval. Naming/legal/operator information, real-provider quality/cost evidence, external operations, privacy obligations and commercial launch remain independent gates. Local automated success is not release approval.

CITYWALK Mobile Core/iOS/Android, Public Web and Admin: **not applicable / untouched**. Marketing acquisition concept: required within this isolated local preview. No native-device or production acceptance claimed.
