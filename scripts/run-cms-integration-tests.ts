import { spawnSync } from "node:child_process";

import { loadDatabaseEnvironment } from "@/db/loadEnvironment";

loadDatabaseEnvironment();

const result = spawnSync(
  process.execPath,
  [
    "node_modules/vitest/vitest.mjs",
    "run",
    "src/lib/admin/content/cms.integration.test.ts",
    "src/lib/content/publicTour.integration.test.ts",
    "src/lib/admin/content/publishingQueue.integration.test.ts",
    "src/lib/partners/partners.integration.test.ts",
    "src/lib/partners/portal.integration.test.ts",
    "src/lib/admin/marketing/qaEvidence.integration.test.ts",
    "src/db/marketingGeneration.integration.test.ts",
    "--no-file-parallelism",
  ],
  {
    env: { ...process.env, CMS_DB_INTEGRATION: "1" },
    stdio: "inherit",
  },
);

if (result.error) {
  console.error(
    `Unable to start the CMS PostgreSQL integration test: ${result.error.message}`,
  );
  process.exitCode = 1;
} else {
  process.exitCode = result.status ?? 1;
}
