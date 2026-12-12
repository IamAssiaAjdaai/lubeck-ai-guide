import { installOfflineGuard } from "./marketing-saas-offline/guard.mjs";
if (process.argv.slice(2).some((arg) => arg !== "--check"))
  throw new Error("OFFLINE_ARGUMENT_NOT_SUPPORTED");
const { transformSync } = await import("esbuild");
transformSync("const warmup: boolean = true", { loader: "ts" });
installOfflineGuard();
process.env.MARKETING_AI_ENABLED = "false";
const { run } = await import("../apps/marketing-saas-api/qa-acceptance/run.ts");
await run(process.argv.includes("--check"));
