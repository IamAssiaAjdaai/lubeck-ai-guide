import { readFile, writeFile } from "node:fs/promises";
import { relative } from "node:path";
import { createHash } from "node:crypto";
const root = process.cwd(),
  dir = "docs/qa/marketing-saas",
  human =
    "/Users/assia/.codex/worktrees/marketing-product-acceptance/lubeck-ai-guide";
const read = async (p) => JSON.parse(await readFile(p, "utf8"));
function inventory(r, base) {
  const map = new Map();
  for (const file of r.testResults) {
    const seen = new Map();
    for (const t of file.assertionResults) {
      const n = seen.get(t.fullName) ?? 0;
      seen.set(t.fullName, n + 1);
      map.set(
        `${relative(base, file.name)} :: ${t.fullName} :: ${n}`,
        t.status,
      );
    }
  }
  if (map.size !== r.numTotalTests) throw Error("COUNT_MISMATCH");
  return map;
}
const current = await read(
    dir + "/creative-04/test-evidence/unit-results.json",
  ),
  old = await read(dir + "/creative-01a/test-evidence/creative-full.json"),
  h = await read(dir + "/creative-01a/test-evidence/human-full.json");
const previous = await read(
  dir + "/creative-03/test-evidence/unit-results.json",
);
const prev = inventory(previous, root);
const c = inventory(current, root),
  o = inventory(old, root),
  b = inventory(h, human);
const oldMissing = [...o.keys()].filter((k) => !c.has(k)),
  changed = [...o.keys()].filter((k) => c.has(k) && c.get(k) !== o.get(k));
const shared = [...b.keys()].filter((k) => o.has(k));
const humanChanged = shared.filter((k) => c.get(k) !== b.get(k));
const files = [...new Set(shared.map((k) => k.split(" :: ")[0]))];
const digest = (x) => createHash("sha256").update(x).digest("hex");
const different = [];
for (const file of files)
  if (
    digest(await readFile(root + "/" + file)) !==
    digest(await readFile(human + "/" + file))
  )
    different.push(file);
const previousDifferences = [...prev.keys()].filter(
  (k) => !c.has(k) || c.get(k) !== prev.get(k),
);
const result = {
  previousCreative03: {
    cases: prev.size,
    statusDifferences: previousDifferences,
    added: [...c.keys()].filter((k) => !prev.has(k)).length,
  },
  status:
    oldMissing.length ||
    changed.length ||
    humanChanged.length ||
    different.length ||
    previousDifferences.length ||
    !current.success
      ? "FAIL"
      : "PASS",
  current: {
    passed: current.numPassedTests,
    skipped: current.numPendingTests,
    failed: current.numFailedTests,
    total: current.numTotalTests,
    files: current.testResults.length,
  },
  baselineCreative: {
    passed: old.numPassedTests,
    skipped: old.numPendingTests,
    total: old.numTotalTests,
  },
  historicalCreativeCasesRetained: o.size,
  missingHistoricalCases: oldMissing,
  historicalStatusDifferences: changed,
  sharedWithHuman: {
    cases: shared.length,
    files: files.length,
    statusDifferences: humanChanged,
    differentSourceFiles: different,
  },
  newSinceOriginalInventory: [...c.keys()]
    .filter((k) => !o.has(k))
    .map((key) => ({ key, status: c.get(key) })),
  humanOnlyCases: [...b.keys()].filter((k) => !o.has(k)).length,
  humanScoresOrTimingsAdded: false,
};
await writeFile(
  dir + "/creative-04/test-suite-reconciliation.json",
  JSON.stringify(result, null, 2) + "\n",
);
if (result.status !== "PASS") process.exitCode = 1;
console.log(
  JSON.stringify({
    ...result,
    newSinceOriginalInventory: result.newSinceOriginalInventory.length,
  }),
);
