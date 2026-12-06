import test, { after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { access, mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";

const controllerPath = new URL("./controller-child.mjs", import.meta.url).pathname;
const senderPath = new URL("./loopback-sender.mjs", import.meta.url).pathname;
const diagnostic = {
  checkedAt: new Date().toISOString(),
  session1Http: 200, session2Http: 200, savedWalksHttp: 200,
  authenticated: "PASS", continuity: "PASS", savedWalkAccess: "PASS",
  sessionFreshness: "PASS", sessionExpiry: "PASS",
  savedWalksAttempted: true, savedWalksOutcome: "HTTP_RESPONSE", failureStage: null,
};
const timeout = (promise, ms, label) => new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error(`${label}_TIMEOUT`)), ms);
  Promise.resolve(promise).then(value => { clearTimeout(timer); resolve(value); }, error => { clearTimeout(timer); reject(error); });
});
let unhandledRejectionCount = 0;
const countUnhandledRejection = () => { unhandledRejectionCount += 1; };
process.on("unhandledRejection", countUnhandledRejection);
after(() => {
  process.off("unhandledRejection", countUnhandledRejection);
  assert.equal(unhandledRejectionCount, 0, "no unhandled Promise rejections during standalone testability tests");
});

function spawnTracked(path, args, env, withControl = false) {
  const child = spawn(process.execPath, [path, ...args], {
    env: { ...process.env, ...env },
    stdio: withControl ? ["pipe", "pipe", "pipe", "pipe"] : ["pipe", "pipe", "pipe"],
  });
  const state = { child, stdout: "", stderr: "", stdoutBuffer: "", controlBuffer: "", messages: [], waiters: [], events: { spawn: false, error: null, exit: null, close: null } };
  state.closePromise = new Promise(resolve => { state.resolveClose = resolve; });
  child.once("spawn", () => { state.events.spawn = true; });
  child.once("error", error => { state.events.error = error.code ?? "ERROR"; });
  child.once("exit", (code, signal) => { state.events.exit = { code, signal }; });
  child.once("close", (code, signal) => {
    state.events.close = { code, signal };
    state.resolveClose(state.events.close);
  });
  const consume = (field, chunk) => {
    state[field] += chunk.toString();
    const bufferField = field === "stdout" ? "stdoutBuffer" : "stderrBuffer";
    state[bufferField] += chunk.toString();
    const lines = state[bufferField].split("\n");
    state[bufferField] = lines.pop();
    if (field === "stdout") for (const line of lines) {
      try { publish(JSON.parse(line)); } catch { /* non-protocol output remains buffered for assertions */ }
    }
  };
  const publish = message => {
    const index = state.waiters.findIndex(waiter => waiter.predicate(message));
    if (index >= 0) state.waiters.splice(index, 1)[0].resolve(message);
    else state.messages.push(message);
  };
  state.waitMessage = (predicate, label = "MESSAGE") => {
    const index = state.messages.findIndex(predicate);
    if (index >= 0) return Promise.resolve(state.messages.splice(index, 1)[0]);
    return new Promise((resolve, reject) => {
      const waiter = { predicate, resolve: message => { clearTimeout(timer); resolve(message); } };
      const timer = setTimeout(() => {
        state.waiters = state.waiters.filter(item => item !== waiter);
        reject(new Error(`${label}_TIMEOUT`));
      }, 3000);
      state.waiters.push(waiter);
    });
  };
  child.stdout.on("data", chunk => consume("stdout", chunk));
  child.stderr.on("data", chunk => consume("stderr", chunk));
  if (withControl) child.stdio[3].on("data", chunk => {
    state.controlBuffer += chunk.toString();
    const lines = state.controlBuffer.split("\n");
    state.controlBuffer = lines.pop();
    for (const line of lines) {
      try { publish(JSON.parse(line)); } catch { /* malformed child control output is ignored and times out */ }
    }
  });
  return state;
}

const testEnv = extra => ({ CITYWALK_POC_TEST_MODE: "1", ...extra });
async function startController(root, { testMode = true, keepAlive = false, failWrite = false, optIn = "both" } = {}) {
  const inbox = join(root, randomUUID());
  const args = testMode || optIn === "arg-only" ? ["--poc-test-mode"] : [];
  const env = { CITYWALK_INBOX: inbox };
  if (testMode || optIn === "env-only") Object.assign(env, testEnv({
    ...(keepAlive ? { CITYWALK_POC_TEST_KEEP_ALIVE: "1" } : {}),
    ...(failWrite ? { CITYWALK_POC_TEST_FAIL_RECEIPT_WRITE: "1" } : {}),
  }));
  const state = spawnTracked(controllerPath, args, env, testMode);
  const ready = await state.waitMessage(message => message.type === "READY", "READY");
  assert.equal(ready.listener, "127.0.0.1");
  if (testMode && keepAlive) assert.equal((await state.waitMessage(message => message.type === "CONTROL_READY", "CONTROL_READY")).type, "CONTROL_READY");
  return { state, ready, inbox };
}
function sendControl(controller, action) {
  const id = randomUUID();
  controller.state.child.stdio[3].write(JSON.stringify({ type: "CONTROL", id, action }) + "\n");
  return controller.state.waitMessage(message => message.type === "CONTROL_ACK" && message.id === id, action);
}
function spawnSender(ready, { timeoutMs } = {}) {
  const testMode = timeoutMs !== undefined;
  const args = testMode ? ["--poc-test-mode"] : [];
  const env = { CITYWALK_HANDOFF: JSON.stringify(ready) };
  if (testMode) Object.assign(env, testEnv({ CITYWALK_POC_TEST_TIMEOUT_MS: String(timeoutMs) }));
  const sender = spawnTracked(senderPath, args, env);
  sender.child.stdin.end(JSON.stringify(diagnostic));
  return sender;
}
async function stop(state, signal = "SIGTERM") {
  if (!state || state.events.close) return state?.events.close;
  state.child.kill(signal);
  return timeout(state.closePromise, 4000, "CHILD_CLOSE");
}
async function tempRoot(t) {
  const root = await mkdtemp(join(tmpdir(), "citywalk-test-hooks-"));
  t.after(async () => {
    await rm(root, { recursive: true, force: true });
    await assert.rejects(access(root), { code: "ENOENT" });
  });
  return root;
}
function assertProcessClean(state) {
  assert.equal(state.events.spawn, true);
  assert.equal(state.events.error, null);
  assert.ok(state.events.exit);
  assert.ok(state.events.close);
  assert.equal(state.waiters.length, 0);
  assert.equal(state.messages.length, 0);
  assert.equal(state.child.stdout.destroyed, true);
  assert.equal(state.child.stderr.destroyed, true);
  if (state.child.stdio[3]) assert.equal(state.child.stdio[3].destroyed, true);
}

test("test-only settings require both explicit opt-ins; default one-receipt lifecycle is unchanged", async t => {
  const root = await tempRoot(t);
  for (const optIn of ["none", "env-only", "arg-only"]) {
    const controller = await startController(root, { testMode: false, optIn, keepAlive: true, failWrite: true });
    try {
      const sender = spawnSender(controller.ready);
      const senderClose = await timeout(sender.closePromise, 4000, `SENDER_CLOSE_${optIn}`);
      const controllerClose = await timeout(controller.state.closePromise, 4000, `CONTROLLER_CLOSE_${optIn}`);
      assert.equal(senderClose.code, 0, `${optIn}: ${JSON.stringify({ senderStdout: sender.stdout, senderStderr: sender.stderr, controllerStderr: controller.state.stderr, controllerEvents: controller.state.events })}`);
      assert.equal((await sender.waitMessage(message => message.sender === "ACK_CONFIRMED", "SENDER_ACK")).handoffId, controller.ready.handoffId);
      assert.equal(controllerClose.code, 0);
      assert.deepEqual(await readdir(controller.inbox), [`${controller.ready.handoffId}.json`]);
      assert.equal(controller.state.events.spawn, true);
      assert.ok(sender.events.exit && sender.events.close);
      assert.ok(controller.state.events.exit && controller.state.events.close);
      assertProcessClean(sender);
      assertProcessClean(controller.state);
      assert.doesNotMatch(controller.state.stderr + sender.stderr, new RegExp(controller.ready.capability));
    } finally {
      await stop(controller.state);
    }
  }
});

test("one live standalone test-mode process accepts one receipt then rejects duplicate submission", async t => {
  const root = await tempRoot(t);
  const controller = await startController(root, { keepAlive: true });
  try {
    assert.equal((await sendControl(controller, "SET_INBOX=/tmp/unsafe")).ok, false);
    const first = spawnSender(controller.ready);
    assert.equal((await timeout(first.closePromise, 4000, "FIRST_SENDER")).code, 0);
    const firstAck = await first.waitMessage(message => message.sender === "ACK_CONFIRMED", "FIRST_ACK");
    assert.equal(firstAck.handoffId, controller.ready.handoffId);
    const second = spawnSender(controller.ready);
    assert.equal((await timeout(second.closePromise, 4000, "DUPLICATE_SENDER")).code, 3);
    const duplicate = await fetch(controller.ready.url + "/handoff", {
      method: "POST",
      headers: { "content-type": "application/json", "x-citywalk-handoff-id": controller.ready.handoffId, authorization: `Bearer ${controller.ready.capability}` },
      body: JSON.stringify(diagnostic),
    });
    assert.equal(duplicate.status, 409);
    assert.deepEqual(await readdir(controller.inbox), [`${controller.ready.handoffId}.json`]);
    const stored = JSON.parse(await readFile(join(controller.inbox, `${controller.ready.handoffId}.json`), "utf8"));
    assert.equal(stored.handoffId, controller.ready.handoffId);
    assert.equal(controller.state.events.close, null);
    assert.ok(first.events.exit && first.events.close && second.events.exit && second.events.close);
    assertProcessClean(first);
    assertProcessClean(second);
  } finally {
    await stop(controller.state);
  }
  assertProcessClean(controller.state);
});

test("test-only receipt persistence failure returns 507 and never emits an accepted ACK", async t => {
  const root = await tempRoot(t);
  const controller = await startController(root, { failWrite: true });
  try {
    const sender = spawnSender(controller.ready);
    assert.equal((await timeout(sender.closePromise, 4000, "WRITE_FAILURE_SENDER")).code, 3);
    assert.match(sender.stderr, /"status":507/);
    assert.doesNotMatch(sender.stdout, /ACK_CONFIRMED/);
    assert.deepEqual(await readdir(controller.inbox), []);
    assert.equal((await controller.state.closePromise).code, 0);
    assert.equal(sender.events.close?.code, 3);
    assertProcessClean(sender);
  } finally {
    await stop(controller.state);
  }
  assertProcessClean(controller.state);
});

test("controller shutdown at the pre-persistence barrier rejects in-flight submission without receipt", async t => {
  const root = await tempRoot(t);
  const controller = await startController(root, { keepAlive: true });
  try {
    assert.equal((await sendControl(controller, "ARM_PAUSE_BEFORE_RECEIPT")).ok, true);
    const sender = spawnSender(controller.ready);
    const paused = await controller.state.waitMessage(message => message.type === "EVENT" && message.event === "SUBMISSION_PAUSED_BEFORE_RECEIPT", "PRE_RECEIPT_PAUSE");
    assert.equal(paused.event, "SUBMISSION_PAUSED_BEFORE_RECEIPT");
    controller.state.child.kill("SIGTERM");
    const [senderClose, controllerClose] = await Promise.all([
      timeout(sender.closePromise, 4000, "SHUTDOWN_SENDER"),
      timeout(controller.state.closePromise, 4000, "SHUTDOWN_CONTROLLER"),
    ]);
    assert.equal(senderClose.code, 3);
    assert.match(sender.stderr, /"status":503/);
    assert.equal(controllerClose.code, 0);
    assert.doesNotMatch(sender.stdout, /ACK_CONFIRMED/);
    assert.deepEqual(await readdir(controller.inbox), []);
    assert.ok(sender.events.exit && sender.events.close && controller.state.events.exit && controller.state.events.close);
    assertProcessClean(sender);
    assertProcessClean(controller.state);
  } finally {
    await stop(controller.state);
  }
});

test("bounded test-only sender timeout against explicit pre-ACK hold preserves durable receipt without ACK", async t => {
  const root = await tempRoot(t);
  const controller = await startController(root, { keepAlive: true });
  let sender;
  try {
    assert.equal((await sendControl(controller, "ARM_PAUSE_BEFORE_ACK")).ok, true);
    sender = spawnSender(controller.ready, { timeoutMs: 150 });
    const paused = await controller.state.waitMessage(message => message.type === "EVENT" && message.event === "SUBMISSION_PAUSED_BEFORE_ACK", "PRE_ACK_PAUSE");
    assert.equal(paused.event, "SUBMISSION_PAUSED_BEFORE_ACK");
    assert.equal((await timeout(sender.closePromise, 3000, "SENDER_TIMEOUT")).code, 4);
    assert.doesNotMatch(sender.stdout, /ACK_CONFIRMED/);
    const receiptPath = join(controller.inbox, `${controller.ready.handoffId}.json`);
    const receipt = JSON.parse(await readFile(receiptPath, "utf8"));
    assert.equal(receipt.handoffId, controller.ready.handoffId);
    assert.deepEqual(await readdir(controller.inbox), [`${controller.ready.handoffId}.json`]);
    assert.equal((await sendControl(controller, "RELEASE_BEFORE_ACK")).ok, true);
  } finally {
    await stop(controller.state);
  }
  assertProcessClean(sender);
  assertProcessClean(controller.state);
});
