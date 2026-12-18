#!/usr/bin/env node
/**
 * Publish a JS-only fix to installed builds over the air (#502, C6).
 *
 *   npm run update:publish -- store-beta --message "Fix German walk times"
 *   npm run update:publish -- production --message "..." --platform ios
 *   add --dry-run to print the command without publishing
 *
 * Why a script: `eas update` bundles the JS on this machine and does NOT read
 * the `env` block of eas.json. Without it, EXPO_PUBLIC_CITYWALK_ENV falls back
 * to "development" and the update would point store builds at a dev server.
 * This script applies the same env the build profile used, publishes to that
 * profile's own channel, and refuses uncommitted mobile code.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/** Profiles whose binaries run published updates (not dev clients). */
export const UPDATABLE_PROFILES = ["store-beta", "production", "preview", "christmas-qa"];
const PLATFORMS = ["all", "ios", "android"];

export function resolveProfile(build, name, seen = new Set()) {
  const profile = build[name];
  if (!profile) throw new Error(`Unknown EAS build profile "${name}".`);
  if (seen.has(name)) throw new Error(`EAS profile "${name}" extends itself.`);
  seen.add(name);
  const parent = profile.extends ? resolveProfile(build, profile.extends, seen) : {};
  return {
    ...parent,
    ...profile,
    env: { ...parent.env, ...profile.env },
  };
}

export function parseArgs(argv) {
  const args = { profile: undefined, message: undefined, platform: "all", dryRun: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--message") args.message = argv[++i];
    else if (arg === "--platform") args.platform = argv[++i];
    else if (arg === "--dry-run") args.dryRun = true;
    else if (!arg.startsWith("-") && !args.profile) args.profile = arg;
    else throw new Error(`Unknown argument "${arg}".`);
  }
  return args;
}

export function planUpdate(easJson, args) {
  if (!UPDATABLE_PROFILES.includes(args.profile)) {
    throw new Error(`Choose one of: ${UPDATABLE_PROFILES.join(", ")}.`);
  }
  if (!args.message?.trim()) throw new Error("--message is required, so the update can be traced.");
  if (!PLATFORMS.includes(args.platform)) throw new Error(`--platform must be one of: ${PLATFORMS.join(", ")}.`);
  const profile = resolveProfile(easJson.build, args.profile);
  if (profile.channel !== args.profile) {
    throw new Error(`Profile "${args.profile}" must publish to its own channel (found "${profile.channel}").`);
  }
  if (!profile.env.EXPO_PUBLIC_CITYWALK_ENV) {
    throw new Error(`Profile "${args.profile}" sets no EXPO_PUBLIC_CITYWALK_ENV.`);
  }
  const command = [
    "eas-cli", "update",
    "--channel", profile.channel,
    "--message", args.message.trim(),
    "--platform", args.platform,
    "--non-interactive",
  ];
  if (profile.environment) command.push("--environment", profile.environment);
  return { channel: profile.channel, env: profile.env, command };
}

function main() {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const easJson = JSON.parse(readFileSync(new URL("../eas.json", import.meta.url), "utf8"));
  const plan = planUpdate(easJson, parseArgs(process.argv.slice(2)));
  const dryRun = process.argv.includes("--dry-run");
  const dirty = execFileSync("git", ["status", "--porcelain", "--", ".", "../packages"], { cwd: root, encoding: "utf8" }).trimEnd();
  if (dirty && !dryRun) throw new Error(`Commit the mobile code first; uncommitted changes:\n${dirty}`);
  if (dirty) console.warn(`Warning: uncommitted mobile changes; a real publish would refuse.\n${dirty}`);
  const commit = execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: root, encoding: "utf8" }).trim();
  const messageIndex = plan.command.indexOf("--message") + 1;
  plan.command[messageIndex] = `${plan.command[messageIndex]} (${commit})`;

  console.log(`Channel: ${plan.channel}`);
  for (const [key, value] of Object.entries(plan.env)) console.log(`  ${key}=${value}`);
  console.log(`npx ${plan.command.join(" ")}`);
  if (dryRun) return;

  const result = spawnSync("npx", plan.command, { cwd: root, stdio: "inherit", env: { ...process.env, ...plan.env } });
  process.exitCode = result.status ?? 1;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    main();
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
