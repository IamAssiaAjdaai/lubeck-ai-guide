import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../", import.meta.url));
const mode = process.argv[2] ?? "demo";
if (!["demo", "migrate", "verify", "sweep"].includes(mode))
  throw new Error("Use demo, migrate, verify or sweep");
const env = {
  ...process.env,
  MARKETING_DATABASE_URL:
    process.env.MARKETING_DATABASE_URL ??
    "postgresql://marketing_creative_qa:synthetic_creative_only@127.0.0.1:55499/marketing_creative_01_qa",
  MARKETING_AUTH_SECRET:
    process.env.MARKETING_AUTH_SECRET ?? randomBytes(48).toString("hex"),
  MARKETING_ORIGIN: "http://127.0.0.1:3168",
  MARKETING_API_ORIGIN: "http://127.0.0.1:3169",
  MARKETING_API_PORT: "3169",
  MARKETING_MAIL_DIRECTORY: root + ".qa-mail",
  MARKETING_DEMO_MODE: "true",
  MARKETING_WORKSPACE_UX_ENABLED: process.env.MARKETING_WORKSPACE_UX_ENABLED ?? "true",
  MARKETING_AI_ENABLED: "false",
  MARKETING_REAL_IMAGE_TRANSPORT_ENABLED: "false",
  MARKETING_REAL_IMAGE_SPEND_APPROVED: "false",
  MARKETING_REAL_IMAGE_AUTHORIZED_UNTIL: "",
  MARKETING_REAL_IMAGE_PRICE_BOUND_VERIFIED: "false",
  MARKETING_CREATIVE_QA_ENABLED: "true",
  MARKETING_CREATIVE_KILL_SWITCH:
    process.env.MARKETING_CREATIVE_KILL_SWITCH ?? "false",
};
const children = [];
function run(args) {
  const child = spawn(
    process.execPath,
    [
      "--import",
      root + "scripts/marketing-creative-offline-guard.mjs",
      ...args,
    ],
    { cwd: root, env, stdio: "inherit" },
  );
  children.push(child);
  return child;
}
if (mode === "demo") {
  run([
    "--conditions=react-server",
    "--import",
    "tsx",
    "apps/marketing-saas-api/src/server.ts",
  ]);
  run([
    "node_modules/vite/bin/vite.js",
    "--config",
    "apps/marketing-saas/vite.config.ts",
    "--port",
    "3168",
  ]);
} else
  run([
    "--conditions=react-server",
    "--import",
    "tsx",
    mode === "sweep"
      ? "apps/marketing-saas-api/src/creative/sweep.ts"
      : `apps/marketing-saas-api/src/${mode}.ts`,
  ]);
for (const child of children)
  child.on("exit", (code) => {
    for (const sibling of children)
      if (sibling !== child) sibling.kill("SIGTERM");
    process.exitCode = code ?? 1;
  });
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => {
    for (const child of children) child.kill("SIGTERM");
  });
