# Image API contract review — documentation only, 2026-10-22

The official model catalog lists `gpt-image-2.5-flare-2026-09-08` and `gpt-image-2.5-sunburst-2026-09-08`. The offline serializer pins Flare by default and accepts the pinned Sunburst alternative. Both are documented for image generation/editing. This establishes documentation availability only: account entitlement, regional access and actual endpoint operation were **not queried or demonstrated**. Sources: [Flare](https://developers.openai.com/api/docs/models/gpt-image-2.5-flare), [Sunburst](https://developers.openai.com/api/docs/models/gpt-image-2.5-sunburst).

The generation contract prepares JSON for `/v1/images/generations`: one result, low quality, opaque background, automatic moderation, no stream, PNG or WebP. It requests 1024×1024, 1024×1280 or 1536×864 for the three supported ratios; these dimensions follow the documented divisible-by-16 custom-size rules. It does not use the obsolete `response_format` field. The parser accepts bounded base64 image bytes and rejects response URLs rather than fetching them. Source: [Create image](https://developers.openai.com/api/reference/resources/images/methods/generate).

Reference-based edits prepare `/v1/images/edits` multipart descriptors with `image[]` byte parts and sanitized constant filenames. Selected references must match approved server bindings and stored hashes. An edit needs at least one reference; reference input is not silently discarded into text-only generation. The contract supports PNG/WebP ingestion and ignores nonessential response context. Source: [Create image edit](https://developers.openai.com/api/reference/resources/images/methods/edit).

## What actually executes

`image-adapter.ts` contains a production-shaped server-only port, request serializer, bounded response decoder, timeout/error classification and an authored-fixture provider. The latter executes serializer → fixed authored JSON → decoder → existing compositor/storage/review/export, with **mock provenance**. There is no HTTP/SDK transport, credential reader, retry loop, remote URL downloader or environment option enabling OpenAI. `disabledOpenAIProvider` always rejects; runtime dispatch rejects non-mock providers. A fixture result does not prove vendor schema tolerance, model access, fidelity, moderation or billing behavior.

The customer-facing provider remains the existing procedural mock. Reference photos are verified but not photographically edited; the UI states this. Exact logo and typography overlays remain deterministic. PNG is the only customer export in this sprint; WebP is an executable **adapter-contract fixture**, not an advertised live product capability.

The old future-provider design types remain compatible and the Seedance interface is untouched. There is one existing Creative service/storage/version system and one existing image/video charge ledger; no alternate studio, provider billing store or persistence engine was introduced.
