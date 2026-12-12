import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { cases, coverage, questions } from "./fixtures";
import { sourceFor, authoredDraft } from "../qa-v2/fixtures";
import { assemble } from "../qa-v2/engine";
import { sufficiency, consolidated } from "./product";
import { semanticEvidence } from "./semantic";
import { packetArtifacts } from "./packet";
export async function run(check: boolean) {
  const guard = (globalThis as Record<symbol, { blocked: number }>)[
    Symbol.for("marketing.offline.guard")
  ];
  if (!guard) throw new Error("OFFLINE_GUARD_REQUIRED");
  const rows = cases.map((s, i) => {
    const p = assemble(authoredDraft(s), sourceFor(s)),
      review = consolidated(p),
      gate = sufficiency(p.source, coverage(i), questions[s.id] ?? []);
    return {
      id: s.id,
      gate,
      oldDecisions: p.flags.length,
      groupedDraftDecisions: review.ownerDecisions,
      postGenerationOwnerDecisions:
        gate.state === "ready_for_offline_candidate"
          ? review.ownerDecisions
          : 0,
      preGenerationThemeDecisions: 3,
      specialistRequired: review.specialistRequired,
      claims: review.claims,
      finalReview: review.finalEditorial,
    };
  });
  const { files, key, orders } = packetArtifacts();
  const summary = {
    reviewedCommit: "4810ce7986bed93dc8b37ce83c299cb66650db2f",
    ready: rows
      .filter((r) => r.gate.state === "ready_for_offline_candidate")
      .map((r) => r.id),
    paused: rows
      .filter((r) => r.gate.state === "needs_information")
      .map((r) => r.id),
    oldItems: rows.reduce((n, r) => n + r.oldDecisions, 0),
    groupedDraftDecisions: rows.reduce(
      (n, r) => n + r.groupedDraftDecisions,
      0,
    ),
    admittedPostGenerationDecisions: rows.reduce(
      (n, r) => n + r.postGenerationOwnerDecisions,
      0,
    ),
    coverage:
      "Authored simulated trust metadata. No real SME timing, human grades or real business verification.",
    actualAIRequests: 0,
    actualSpendEur: 0,
    humanScores: 0,
  };
  files["results.json"] =
    JSON.stringify(
      { summary, rows, semanticChallenges: semanticEvidence() },
      null,
      2,
    ) + "\n";
  files["coordinator/KEY.json"] =
    JSON.stringify(
      {
        seedPolicy:
          "Persisted random seed; distribution bundles must exclude coordinator and QA sources.",
        key,
        orders,
      },
      null,
      2,
    ) + "\n";
  files["coordinator/START.md"] =
    "# Coordinator only\n\nDo not distribute this folder or the repository to blinded reviewers. Give each person ONLY their own reviewer bundle. Source links reveal variant identity. Lock both sheets before opening the key. All source output links are pinned to the exact reviewed commit; SHA-256 records permit audit. Do not contact reviewers automatically.\n\n" +
    key
      .map(
        (k) =>
          `- ${k.sampleId}: [original ${k.caseId}/${k.mode}](${k.sourceUrl}) · SHA-256 ${k.sourceSha256}`,
      )
      .join("\n") +
    "\n";
  const root = join(process.cwd(), "docs/qa/marketing-saas/product-420");
  for (const [name, value] of Object.entries(files)) {
    const target = join(root, name);
    if (check) {
      if ((await readFile(target, "utf8")) !== value)
        throw new Error("EVIDENCE_DRIFT:" + name);
    } else {
      await mkdir(join(target, ".."), { recursive: true });
      await writeFile(target, value);
    }
  }
  if (guard.blocked) throw new Error("OFFLINE_TRANSPORT_ATTEMPT");
  console.log(
    JSON.stringify({
      offline: "PASS",
      artifacts: Object.keys(files).length,
      ...summary,
    }),
  );
}
