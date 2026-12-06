import { createInterface } from "node:readline";
import { Socket } from "node:net";
import { start } from "./loopback-controller.mjs";

const inbox = process.env.CITYWALK_INBOX;
const testMode = process.argv.includes("--poc-test-mode") && process.env.CITYWALK_POC_TEST_MODE === "1";
if (!inbox) process.exit(2);

let releaseReceiptPause;
let releaseAckPause;
let pauseReceiptArmed = false;
let pauseAckArmed = false;
const control = testMode ? new Socket({ fd: 3, readable: true, writable: true }) : null;
control?.on("error", () => {});
const sendControl = message => {
  if (control?.writable) control.write(JSON.stringify(message) + "\n");
};
const testHooks = testMode ? {
  beforeReceiptWrite: async () => {
    if (!pauseReceiptArmed) return;
    pauseReceiptArmed = false;
    sendControl({ type: "EVENT", event: "SUBMISSION_PAUSED_BEFORE_RECEIPT" });
    await new Promise(resolve => { releaseReceiptPause = resolve; });
  },
  beforeAck: async () => {
    if (!pauseAckArmed) return;
    pauseAckArmed = false;
    sendControl({ type: "EVENT", event: "SUBMISSION_PAUSED_BEFORE_ACK" });
    await new Promise(resolve => { releaseAckPause = resolve; });
  },
  releaseWaiters: () => {
    releaseReceiptPause?.();
    releaseAckPause?.();
  },
} : undefined;

if (testMode && control) {
  const lines = createInterface({ input: control });
  lines.on("line", line => {
    if (line.length > 512) {
      sendControl({ type: "CONTROL_REJECTED", reason: "INVALID_CONTROL" });
      return;
    }
    let message;
    try { message = JSON.parse(line); } catch { return; }
    if (!message || typeof message !== "object" || Array.isArray(message) ||
        Object.keys(message).length !== 3 || message.type !== "CONTROL" ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(message.id)) return;
    const actions = {
      ARM_PAUSE_BEFORE_RECEIPT: () => { pauseReceiptArmed = true; },
      RELEASE_BEFORE_RECEIPT: () => { releaseReceiptPause?.(); },
      ARM_PAUSE_BEFORE_ACK: () => { pauseAckArmed = true; },
      RELEASE_BEFORE_ACK: () => { releaseAckPause?.(); },
    };
    const action = actions[message.action];
    if (!action) return sendControl({ type: "CONTROL_ACK", id: message.id, ok: false });
    action();
    sendControl({ type: "CONTROL_ACK", id: message.id, ok: true });
  });
}

let controller;
let closing = false;
try {
  const failReceiptWrite = testMode && process.env.CITYWALK_POC_TEST_FAIL_RECEIPT_WRITE === "1";
  controller = await start({
    inbox,
    ttlMs: Number(process.env.CITYWALK_TTL_MS || 120000),
    failReceiptWrite,
    testHooks,
  });
  process.stdout.write(JSON.stringify({ type: "READY", url: controller.url, handoffId: controller.handoffId, capability: controller.capability, expiresAt: controller.expiresAt, listener: "127.0.0.1" }) + "\n");
  if (testMode && process.env.CITYWALK_POC_TEST_KEEP_ALIVE === "1") {
    sendControl({ type: "CONTROL_READY" });
    process.once("SIGTERM", close);
    process.once("SIGINT", close);
  }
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

if (!(testMode && process.env.CITYWALK_POC_TEST_KEEP_ALIVE === "1")) {
  process.on("SIGTERM", close);
  process.on("SIGINT", close);
}
await controller.waitForReceipt();
if (!(testMode && process.env.CITYWALK_POC_TEST_KEEP_ALIVE === "1")) await close();
