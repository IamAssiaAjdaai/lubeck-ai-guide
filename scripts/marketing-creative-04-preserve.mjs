import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
const [beforeFile, protectedFile, human] = process.argv.slice(2);
if (!human)
  throw Error(
    "Usage: node script BEFORE_MANIFEST PROTECTED_MANIFEST HUMAN_WORKTREE",
  );
const hash = async (p) =>
  createHash("sha256")
    .update(await readFile(p))
    .digest("hex");
const before = JSON.parse(await readFile(beforeFile, "utf8")),
  protectedFiles = JSON.parse(await readFile(protectedFile, "utf8"));
const changes = [],
  missing = [],
  historical = [];
for (const [file, expected] of Object.entries(before))
  try {
    if ((await hash(file)) !== expected) {
      changes.push(file);
      if (file.startsWith("docs/qa/")) historical.push(file);
    }
  } catch {
    missing.push(file);
  }
const humanChanges = [];
for (const [file, expected] of Object.entries(protectedFiles))
  try {
    if ((await hash(human + "/" + file)) !== expected) humanChanges.push(file);
  } catch {
    humanChanges.push(file);
  }
const tracked = execFileSync("git", ["diff", "--name-only"], {
  encoding: "utf8",
})
  .trim()
  .split("\n")
  .filter(Boolean);
const baselineTracked = tracked.filter((f) => !Object.hasOwn(before, f));
const result = {
  status:
    missing.length ||
    historical.length ||
    humanChanges.length ||
    baselineTracked.length
      ? "FAIL"
      : "PASS",
  head: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
  initialUncommittedFiles: Object.keys(before).length,
  changedInitialFiles: changes,
  missingInitialFiles: missing,
  historicalEvidenceChanged: historical,
  humanProtected: {
    total: Object.keys(protectedFiles).length,
    matching: Object.keys(protectedFiles).length - humanChanges.length,
    changed: humanChanges.length,
  },
  unexpectedTrackedChanges: baselineTracked,
  privateBackup:
    "Private pre-sprint tar backup retained outside repository; not a public artifact.",
};
await writeFile(
  "docs/qa/marketing-saas/creative-04/preservation-evidence.json",
  JSON.stringify(result, null, 2) + "\n",
);
console.log(JSON.stringify(result));
if (result.status !== "PASS") process.exitCode = 1;
