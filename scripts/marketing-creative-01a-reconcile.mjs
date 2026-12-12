import { readFile, writeFile, realpath } from "node:fs/promises";
import { relative } from "node:path";
import { createHash } from "node:crypto";
const creative = process.cwd();
const human =
  process.argv[2] ??
  "/Users/assia/.codex/worktrees/marketing-product-acceptance/lubeck-ai-guide";
const directory = "docs/qa/marketing-saas/creative-01a";
const a = JSON.parse(
  await readFile(directory + "/test-evidence/creative-full.json", "utf8"),
);
const b = JSON.parse(
  await readFile(directory + "/test-evidence/human-full.json", "utf8"),
);
function inventory(report, root) {
  const tests = new Map(),
    files = new Map();
  for (const file of report.testResults) {
    const path = relative(root, file.name),
      seen = new Map();
    files.set(path, file);
    for (const test of file.assertionResults) {
      const name = test.fullName,
        ordinal = seen.get(name) ?? 0;
      seen.set(name, ordinal + 1);
      tests.set(`${path} :: ${name} :: ${ordinal}`, {
        file: path,
        name,
        status: test.status,
      });
    }
  }
  if (tests.size !== report.numTotalTests)
    throw new Error("INVENTORY_COUNT_MISMATCH");
  return { tests, files };
}
const c = inventory(a, creative),
  h = inventory(b, human);
const common = [...c.tests.keys()].filter((k) => h.tests.has(k));
const creativeOnly = [...c.tests.keys()]
  .filter((k) => !h.tests.has(k))
  .map((k) => c.tests.get(k));
const humanOnly = [...h.tests.keys()]
  .filter((k) => !c.tests.has(k))
  .map((k) => h.tests.get(k));
const statusDifferences = common.filter(
  (k) => c.tests.get(k).status !== h.tests.get(k).status,
);
const commonFiles = [...c.files.keys()].filter((k) => h.files.has(k));
const changedCommonFiles = [];
for (const file of commonFiles) {
  const [x, y] = await Promise.all([
    readFile(creative + "/" + file),
    readFile(human + "/" + file),
  ]);
  if (!x.equals(y)) changedCommonFiles.push(file);
}
const count = (values) =>
  Object.fromEntries(
    [...new Set(values.map((t) => t.status))].map((s) => [
      s,
      values.filter((t) => t.status === s).length,
    ]),
  );
const result = {
  creative: {
    passed: a.numPassedTests,
    skipped: a.numPendingTests,
    failed: a.numFailedTests,
    total: a.numTotalTests,
    files: c.files.size,
  },
  human: {
    passed: b.numPassedTests,
    skipped: b.numPendingTests,
    failed: b.numFailedTests,
    total: b.numTotalTests,
    files: h.files.size,
  },
  common: {
    tests: common.length,
    files: commonFiles.length,
    statuses: count(common.map((k) => c.tests.get(k))),
    statusDifferences,
    changedCommonFiles,
  },
  creativeOnly: {
    count: creativeOnly.length,
    statuses: count(creativeOnly),
    tests: creativeOnly,
  },
  humanOnly: {
    count: humanOnly.length,
    statuses: count(humanOnly),
    tests: humanOnly,
  },
  explanation:
    "1668 = 1615 shared passes + 53 Human Acceptance passes; 1625 = 1615 shared passes + 10 Creative non-DB passes. Difference 43 = 53 - 10. Creative adds 18 DB tests skipped in its general run, explicitly passed separately. Python's 9 cases are inside a Vitest wrapper, not 9 additional Vitest results.",
  sharedInstalledDependencies:
    (await realpath(creative + "/node_modules")) ===
    (await realpath(human + "/node_modules")),
  configHashes: {},
};
for (const path of ["vitest.config.ts", "tsconfig.json"]) {
  const x = await readFile(creative + "/" + path),
    y = await readFile(human + "/" + path);
  result.configHashes[path] = {
    same: x.equals(y),
    sha256: createHash("sha256").update(x).digest("hex"),
  };
}
if (
  !a.success ||
  !b.success ||
  statusDifferences.length ||
  changedCommonFiles.length
)
  throw new Error("RECONCILIATION_FAILED");
await writeFile(
  directory + "/test-suite-reconciliation.json",
  JSON.stringify(result, null, 2) + "\n",
);
console.log(
  JSON.stringify(
    {
      creative: result.creative,
      human: result.human,
      common: result.common,
      creativeOnly: count(creativeOnly),
      humanOnly: count(humanOnly),
      sharedInstalledDependencies: result.sharedInstalledDependencies,
    },
    null,
    2,
  ),
);
