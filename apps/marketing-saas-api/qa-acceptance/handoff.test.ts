// @vitest-environment node
import { expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
it("audits the exact mapping and both blind reviewer bundles portably", () => {
  const result = spawnSync(
    "python3",
    ["apps/marketing-saas-api/qa-acceptance/handoff.py", "--portable-check"],
    { encoding: "utf8" },
  );
  expect(result.status, result.stderr).toBe(0);
  expect(result.stdout).toContain("248 -> 35, exact once");
});
it("rejects key, identity, credential, missing-output and path-leak regressions", () => {
  const result = spawnSync(
    "python3",
    ["apps/marketing-saas-api/qa-acceptance/handoff_test.py"],
    { encoding: "utf8" },
  );
  expect(result.status, result.stderr).toBe(0);
  expect(result.stderr).toContain("Ran 9 tests");
});
it("does not prefill real scores, SME durations or missed critical claims", () => {
  const audit = JSON.parse(
    readFileSync(
      "docs/qa/marketing-saas/product-420/handoff/audit.json",
      "utf8",
    ),
  );
  expect(audit.humanScores).toBeNull();
  expect(audit.smeDurations).toBeNull();
  expect(audit.missedCriticalClaims).toBeNull();
  expect(audit.humanGates).toBe("BLOCKED_PENDING_REAL_REVIEWS");
});
