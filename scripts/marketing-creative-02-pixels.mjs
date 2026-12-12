// Authored deterministic mocks only. Executes no provider requests.
import { mkdir, writeFile } from "node:fs/promises";
import {
  compose,
  mockImageProvider,
} from "../apps/marketing-saas-api/src/creative/provider.ts";
import { initialState } from "../apps/marketing-saas-api/src/creative/contract.ts";
const root = "docs/qa/marketing-saas/creative-02/standalone-png";
await mkdir(root, { recursive: true });
for (const ratio of ["1:1", "4:5", "16:9"])
  for (const typography of ["Manrope", "Fraunces"]) {
    const brief = {
      schemaVersion: 1,
      synthetic: true,
      objective: "leistung_erklaeren",
      ratio,
      facts: [{ id: "qa", statement: "Synthetische QA." }],
      editorialText: "Nur QA",
      constraints: [],
      kit: { ...initialState().kit, typography },
      binding: {
        generationId: "00000000-0000-4000-8000-000000000001",
        version: 1,
        postIndex: 0,
        postHash: "qa",
        contextRevision: 2,
        contextHash: "qa",
        kitRevision: 0,
        assets: [],
      },
    };
    await writeFile(
      `${root}/${ratio.replace(":", "x")}-${typography}.png`,
      await compose(brief, await mockImageProvider.background(brief)),
    );
  }
