import { start } from "./loopback-controller.mjs";
const inbox = process.env.CITYWALK_INBOX;
if (!inbox) process.exit(2);
let controller;
let closing = false;
try {
  controller = await start({ inbox, ttlMs: Number(process.env.CITYWALK_TTL_MS || 120000) });
  process.stdout.write(JSON.stringify({type:"READY",url:controller.url,handoffId:controller.handoffId,capability:controller.capability,expiresAt:controller.expiresAt,listener:"127.0.0.1"})+"\n");
} catch {
  process.stderr.write("CONTROLLER_START_FAILED\n");
  process.exit(3);
}
async function close() {
  if (closing) return;
  closing = true;
  const timer = setTimeout(() => process.exit(4), 3000).unref();
  try { await controller.close(); clearTimeout(timer); process.exit(0); }
  catch { process.exit(5); }
}
process.on("SIGTERM", close);
process.on("SIGINT", close);
await controller.waitForReceipt();
await close();
