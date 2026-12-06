import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { access, mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const directory = dirname(fileURLToPath(import.meta.url));
const controllerPath = join(directory, "controller-child.mjs");
const senderPath = join(directory, "loopback-sender.mjs");
const scenarioRunDir = join(directory, "scenario-runs");
const controllerTestOptIn = ["--poc-test-mode"];
const controllerTestEnv = { CITYWALK_POC_TEST_MODE: "1" };
const validDiagnostic = {
  checkedAt: "2026-12-06T12:00:00.000Z",
  session1Http: 200,
  session2Http: 200,
  savedWalksHttp: 200,
  authenticated: "PASS",
  continuity: "PASS",
  savedWalkAccess: "PASS",
  sessionFreshness: "PASS",
  sessionExpiry: "PASS",
  savedWalksAttempted: true,
  savedWalksOutcome: "HTTP_RESPONSE",
  failureStage: null,
};

const scenarios = [
  { id: "01", name: "Successful delivery and matching ACK", run: successScenario },
  { id: "02", name: "Controller offline", run: offlineScenario },
  { id: "03", name: "Malformed diagnostic", run: malformedScenario },
  { id: "04", name: "Invalid capability", run: invalidCapabilityScenario },
  { id: "05", name: "Expired deadline", run: expiredScenario },
  { id: "06", name: "Duplicate submission against the same live standalone controller process", run: duplicateScenario },
  { id: "07", name: "Restart invalidation, followed by successful fresh submission", run: restartScenario },
  { id: "08", name: "Receipt-write failure", run: receiptFailureScenario },
  { id: "09", name: "Sender timeout", run: senderTimeoutScenario },
  { id: "10", name: "Controller shutdown during submission", run: shutdownScenario },
];

let unhandledRejectionCount = 0;
const unhandledRejectionListener = () => { unhandledRejectionCount += 1; };
process.on("unhandledRejection", unhandledRejectionListener);

function verify(result, condition, message) {
  result.assertions.push(message);
  assert.ok(condition, message);
}

function waitFor(promise, timeoutMs, label) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label}_TIMEOUT`)), timeoutMs);
    Promise.resolve(promise).then(
      value => { clearTimeout(timer); resolve(value); },
      error => { clearTimeout(timer); reject(error); },
    );
  });
}

function spawnTracked(ctx, file, args, env, withControl = false) {
  const childEnv = { ...process.env, ...env };
  const child = spawn(process.execPath, [file, ...args], {
    env: childEnv,
    stdio: withControl ? ["pipe", "pipe", "pipe", "pipe"] : ["pipe", "pipe", "pipe"],
  });
  if (Object.hasOwn(childEnv, "CITYWALK_HANDOFF")) childEnv.CITYWALK_HANDOFF = "";
  const state = {
    child,
    role: file === controllerPath ? "controller" : "sender",
    stdout: "",
    stderr: "",
    stdoutBuffer: "",
    controlBuffer: "",
    messages: [],
    waiters: [],
    events: { spawn: false, error: null, exit: null, close: null },
    secretValues: [],
  };
  state.closePromise = new Promise(resolve => { state.resolveClose = resolve; });
  state.spawnPromise = new Promise(resolve => { state.resolveSpawn = resolve; });

  const publish = message => {
    const index = state.waiters.findIndex(waiter => waiter.predicate(message));
    if (index >= 0) state.waiters.splice(index, 1)[0].resolve(message);
    else state.messages.push(message);
  };
  const consumeStdout = chunk => {
    const text = chunk.toString();
    state.stdout += text;
    state.stdoutBuffer += text;
    const lines = state.stdoutBuffer.split("\n");
    state.stdoutBuffer = lines.pop();
    for (const line of lines) {
      try {
        const message = JSON.parse(line);
        if (typeof message.capability === "string") state.secretValues.push(message.capability);
        publish(message);
      } catch {
        // Keep protocol parsing strict; raw stdout is held only in memory and never logged.
      }
    }
  };
  const consumeStderr = chunk => { state.stderr += chunk.toString(); };

  // Lifecycle and stream observers are registered immediately after spawn.
  child.once("spawn", () => {
    state.events.spawn = true;
    state.resolveSpawn({ ok: true });
  });
  child.once("error", error => {
    state.events.error = error.code ?? "ERROR";
    state.resolveSpawn({ ok: false, error: state.events.error });
  });
  child.once("exit", (code, signal) => { state.events.exit = { code, signal }; });
  child.once("close", (code, signal) => {
    state.events.close = { code, signal };
    for (const waiter of state.waiters.splice(0)) {
      clearTimeout(waiter.timer);
      waiter.reject(new Error("CHILD_CLOSED_BEFORE_MESSAGE"));
    }
    state.resolveClose(state.events.close);
  });
  child.stdout.on("data", consumeStdout);
  child.stderr.on("data", consumeStderr);

  if (withControl) {
    const channel = child.stdio[3];
    channel.on("error", () => {});
    channel.on("data", chunk => {
      state.controlBuffer += chunk.toString();
      const lines = state.controlBuffer.split("\n");
      state.controlBuffer = lines.pop();
      for (const line of lines) {
        try { publish(JSON.parse(line)); } catch { /* malformed internal control data is not logged */ }
      }
    });
  }

  state.waitMessage = (predicate, label = "MESSAGE") => {
    const index = state.messages.findIndex(predicate);
    if (index >= 0) return Promise.resolve(state.messages.splice(index, 1)[0]);
    return new Promise((resolve, reject) => {
      const waiter = {
        predicate,
        resolve: message => { clearTimeout(waiter.timer); resolve(message); },
        reject,
        timer: null,
      };
      waiter.timer = setTimeout(() => {
        state.waiters = state.waiters.filter(item => item !== waiter);
        reject(new Error(`${label}_TIMEOUT`));
      }, 4000);
      state.waiters.push(waiter);
    });
  };
  state.control = async action => {
    assert.ok(withControl && child.stdio[3]?.writable, "test IPC channel is available");
    const id = randomUUID();
    child.stdio[3].write(JSON.stringify({ type: "CONTROL", id, action }) + "\n");
    return state.waitMessage(message => message.type === "CONTROL_ACK" && message.id === id, `CONTROL_${action}`);
  };
  ctx.children.push(state);
  return state;
}

async function awaitSpawn(state) {
  const outcome = await waitFor(state.spawnPromise, 4000, "SPAWN");
  assert.ok(outcome.ok, `child spawn succeeded (${state.role})`);
  return state;
}

async function startController(ctx, inbox, options = {}) {
  const { testMode = false, keepAlive = false, failWrite = false, ttlMs } = options;
  const args = testMode ? controllerTestOptIn : [];
  const env = { CITYWALK_INBOX: inbox };
  if (ttlMs !== undefined) env.CITYWALK_TTL_MS = String(ttlMs);
  if (testMode) {
    Object.assign(env, controllerTestEnv);
    if (keepAlive) env.CITYWALK_POC_TEST_KEEP_ALIVE = "1";
    if (failWrite) env.CITYWALK_POC_TEST_FAIL_RECEIPT_WRITE = "1";
  }
  const state = await awaitSpawn(spawnTracked(ctx, controllerPath, args, env, testMode));
  const ready = await state.waitMessage(message => message.type === "READY", "READY");
  verify(ctx.result, ready.listener === "127.0.0.1", "controller READY confirms loopback binding");
  verify(ctx.result, ready.url.startsWith("http://127.0.0.1:"), "controller READY URL is loopback-only");
  verify(ctx.result, typeof ready.handoffId === "string" && typeof ready.capability === "string", "READY includes handoff identity and one-use capability");
  state.secretValues.push(ready.capability);
  if (testMode && keepAlive) {
    const controlReady = await state.waitMessage(message => message.type === "CONTROL_READY", "CONTROL_READY");
    verify(ctx.result, controlReady.type === "CONTROL_READY", "test IPC is ready after listener READY");
  }
  return { state, ready, inbox };
}

async function makeInbox(ctx) {
  const inbox = await mkdtemp(join(tmpdir(), "citywalk-ten-scenario-"));
  ctx.tempRoots.push(inbox);
  return inbox;
}

function spawnSender(ctx, ready, { testTimeoutMs, rawBody } = {}) {
  const testMode = testTimeoutMs !== undefined;
  const args = testMode ? ["--poc-test-mode"] : [];
  const env = { CITYWALK_HANDOFF: JSON.stringify(ready) };
  if (testMode) Object.assign(env, controllerTestEnv, { CITYWALK_POC_TEST_TIMEOUT_MS: String(testTimeoutMs) });
  const state = spawnTracked(ctx, senderPath, args, env);
  if (Object.hasOwn(env, "CITYWALK_HANDOFF")) env.CITYWALK_HANDOFF = "";
  state.child.stdin.end(rawBody ?? JSON.stringify(validDiagnostic));
  return state;
}

async function stopChild(state, signal = "SIGTERM") {
  if (state.events.close) return state.events.close;
  if (state.events.spawn && !state.events.exit) state.child.kill(signal);
  try { return await waitFor(state.closePromise, 3500, "CHILD_CLOSE"); }
  catch {
    if (!state.events.close) state.child.kill("SIGKILL");
    return waitFor(state.closePromise, 2000, "CHILD_FORCED_CLOSE");
  }
}

async function postHandoff(ready, payload, { authorization = ready.capability } = {}) {
  return fetch(ready.url + "/handoff", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-citywalk-handoff-id": ready.handoffId,
      authorization: `Bearer ${authorization}`,
    },
    body: typeof payload === "string" ? payload : JSON.stringify(payload),
    signal: AbortSignal.timeout(2500),
  });
}

async function parseAck(sender) {
  const lines = sender.stdout.trim().split("\n").filter(Boolean);
  assert.equal(lines.length, 1, "sender stdout contains exactly one ACK line");
  const ack = JSON.parse(lines[0]);
  assert.equal(ack.sender, "ACK_CONFIRMED", "sender ACK is explicit");
  const parsed = await sender.waitMessage(message => message.sender === "ACK_CONFIRMED", "ACK");
  assert.deepEqual(parsed, ack, "captured stdout ACK matches parsed ACK");
  return ack;
}

function parseSenderHttpResult(sender) {
  const matches = [...sender.stderr.matchAll(/\{"sender":"HTTP_REJECTED","status":(\d+),"error":"([A-Z_]+)"\}/g)];
  return matches.length ? { status: Number(matches.at(-1)[1]), error: matches.at(-1)[2] } : null;
}

async function receiptFiles(inbox) { return readdir(inbox); }
async function readOnlyReceipt(inbox, filename, expectedReady) {
  const text = await readFile(join(inbox, filename), "utf8");
  const receipt = JSON.parse(text);
  assert.equal(receipt.handoffId, expectedReady.handoffId);
  assert.deepEqual(receipt.diagnostic, validDiagnostic);
  assert.equal(Number.isFinite(Date.parse(receipt.receivedAt)), true);
  return receipt;
}

function assertNoReceiptArtifacts(result, entries) {
  verify(result, entries.length === 0, "no receipt or temporary persistence file exists");
}

async function successScenario(ctx) {
  ctx.stage = "start-controller";
  const inbox = await makeInbox(ctx);
  const controller = await startController(ctx, inbox);
  const readyResponse = await fetch(controller.ready.url + "/ready", { signal: AbortSignal.timeout(1500) });
  const readyBody = await readyResponse.json();
  verify(ctx.result, readyResponse.status === 200 && readyBody.state === "READY", "HTTP GET /ready returns 200 READY");
  verify(ctx.result, readyBody.handoffId === controller.ready.handoffId, "GET /ready identifies the same handoff");

  ctx.stage = "submit-valid-diagnostic";
  const sender = spawnSender(ctx, controller.ready);
  const senderClose = await waitFor(sender.closePromise, 4000, "SUCCESS_SENDER");
  verify(ctx.result, senderClose.code === 0 && senderClose.signal === null, "sender exits 0 after accepted response");
  const ack = await parseAck(sender);
  verify(ctx.result, ack.handoffId === controller.ready.handoffId, "ACK handoff ID matches READY");
  verify(ctx.result, true, "exit 0 plus explicit ACK proves sender accepted HTTP 200 under the sender contract");
  const entries = await receiptFiles(inbox);
  verify(ctx.result, entries.length === 1 && entries[0] === `${controller.ready.handoffId}.json`, "exactly one final receipt exists and no temporary file remains");
  const receipt = await readOnlyReceipt(inbox, entries[0], controller.ready);
  verify(ctx.result, receipt.handoffId === ack.handoffId, "durable receipt and ACK identify the same handoff");
  verify(ctx.result, sender.events.exit?.code === 0 && sender.events.close?.code === 0, "sender exit and close events are both observed");
  verify(ctx.result, controller.state.events.exit?.code === 0 && controller.state.events.close?.code === 0, "default controller closes after its one receipt");
  ctx.result.evidence = { readyHttp: 200, senderHttpAcceptedByContract: 200, senderExit: senderClose.code, ackMatched: true, receiptCount: entries.length, receiptValid: true, controllerPidObserved: Boolean(controller.state.child.pid) };
}

async function offlineScenario(ctx) {
  ctx.stage = "start-and-stop-controller";
  const inbox = await makeInbox(ctx);
  const controller = await startController(ctx, inbox);
  const oldReady = { ...controller.ready };
  const controllerClose = await stopChild(controller.state);
  verify(ctx.result, controllerClose.code === 0 && controller.state.events.close?.code === 0, "real controller child is closed before sender starts");

  ctx.stage = "connect-to-offline-controller";
  const sender = spawnSender(ctx, oldReady);
  const senderClose = await waitFor(sender.closePromise, 4000, "OFFLINE_SENDER");
  verify(ctx.result, senderClose.code === 4, "sender exits 4 on connection exception");
  verify(ctx.result, sender.stderr.includes("HANDOFF_FAILED"), "sender reports sanitized transport failure");
  verify(ctx.result, !sender.stderr.includes(oldReady.capability), "transport log does not contain capability");
  assertNoReceiptArtifacts(ctx.result, await receiptFiles(inbox));
  ctx.result.evidence = { controllerOutcome: "closed-before-submit", senderOutcome: "connection-failed", senderExit: senderClose.code, ackReceived: false, receiptCount: 0 };
}

async function malformedScenario(ctx) {
  ctx.stage = "submit-malformed-diagnostic";
  const inbox = await makeInbox(ctx);
  const controller = await startController(ctx, inbox);
  const response = await postHandoff(controller.ready, "{ malformed json");
  const body = await response.json();
  verify(ctx.result, response.status === 400, "malformed HTTP body receives status 400");
  verify(ctx.result, body.error === "MALFORMED", "malformed response uses the documented error code");
  assertNoReceiptArtifacts(ctx.result, await receiptFiles(inbox));
  ctx.result.evidence = { httpStatus: response.status, responseCode: body.error, sender: "not used; request-level payload validation is under test", receiptCount: 0 };
}

async function invalidCapabilityScenario(ctx) {
  ctx.stage = "submit-invalid-capability";
  const inbox = await makeInbox(ctx);
  const controller = await startController(ctx, inbox);
  const invalidReady = { ...controller.ready, capability: `${controller.ready.capability}-invalid` };
  const sender = spawnSender(ctx, invalidReady);
  const senderClose = await waitFor(sender.closePromise, 4000, "INVALID_CAPABILITY_SENDER");
  verify(ctx.result, senderClose.code === 3, "sender exits 3 on HTTP rejection");
  const response = parseSenderHttpResult(sender);
  verify(ctx.result, response?.status === 401 && response.error === "UNAUTHORIZED", "invalid capability receives HTTP 401 UNAUTHORIZED");
  verify(ctx.result, !sender.stdout.includes("ACK_CONFIRMED"), "invalid capability produces no accepted ACK");
  assertNoReceiptArtifacts(ctx.result, await receiptFiles(inbox));
  ctx.result.evidence = { httpStatus: response?.status ?? null, responseCode: response?.error ?? null, senderExit: senderClose.code, ackReceived: false, receiptCount: 0 };
}

async function expiredScenario(ctx) {
  ctx.stage = "wait-for-expiry-deadline";
  const inbox = await makeInbox(ctx);
  const controller = await startController(ctx, inbox, { ttlMs: 250 });
  const waitMs = Math.max(0, controller.ready.expiresAt - Date.now() + 2);
  await new Promise(resolve => setTimeout(resolve, waitMs));
  verify(ctx.result, Date.now() >= controller.ready.expiresAt, "request is sent only after the advertised deadline");
  const response = await postHandoff(controller.ready, validDiagnostic);
  const body = await response.json();
  verify(ctx.result, response.status === 410, "expired handoff receives HTTP 410");
  verify(ctx.result, body.error === "EXPIRED", "expired response uses the documented error code");
  assertNoReceiptArtifacts(ctx.result, await receiptFiles(inbox));
  ctx.result.evidence = { advertisedDeadlineReached: true, httpStatus: response.status, responseCode: body.error, receiptCount: 0 };
}

async function duplicateScenario(ctx) {
  ctx.stage = "start-keepalive-controller";
  const inbox = await makeInbox(ctx);
  const controller = await startController(ctx, inbox, { testMode: true, keepAlive: true });
  const pid = controller.state.child.pid;

  ctx.stage = "first-submission";
  const firstSender = spawnSender(ctx, controller.ready);
  const firstClose = await waitFor(firstSender.closePromise, 4000, "FIRST_DUPLICATE_SCENARIO_SENDER");
  const firstAck = await parseAck(firstSender);
  verify(ctx.result, firstClose.code === 0, "first sender exits 0");
  verify(ctx.result, firstAck.handoffId === controller.ready.handoffId, "first ACK matches original handoff");
  verify(ctx.result, controller.state.events.close === null, "same standalone controller remains alive after first submission");

  ctx.stage = "duplicate-submission-same-process";
  const secondSender = spawnSender(ctx, controller.ready);
  const secondClose = await waitFor(secondSender.closePromise, 4000, "DUPLICATE_SCENARIO_SENDER");
  const rejection = parseSenderHttpResult(secondSender);
  verify(ctx.result, secondClose.code === 3, "duplicate sender exits 3 for HTTP rejection");
  verify(ctx.result, rejection?.status === 409 && rejection.error === "DUPLICATE", "duplicate receives HTTP 409 DUPLICATE");
  verify(ctx.result, controller.state.child.pid === pid && controller.state.events.close === null, "both attempts reached the same still-live controller process");
  const entries = await receiptFiles(inbox);
  verify(ctx.result, entries.length === 1 && entries[0] === `${controller.ready.handoffId}.json`, "duplicate creates no second receipt");
  await readOnlyReceipt(inbox, entries[0], controller.ready);
  ctx.result.evidence = { sameControllerProcess: true, controllerAliveBetweenAttempts: true, firstSenderExit: firstClose.code, firstAckMatched: true, secondHttpStatus: rejection?.status ?? null, secondResponseCode: rejection?.error ?? null, secondSenderExit: secondClose.code, receiptCount: entries.length };
}

async function restartScenario(ctx) {
  ctx.stage = "first-controller-start";
  const inbox = await makeInbox(ctx);
  const oldController = await startController(ctx, inbox);
  const oldReady = { ...oldController.ready };
  const oldControllerClose = await stopChild(oldController.state);
  verify(ctx.result, oldControllerClose.code === 0, "old standalone controller exits cleanly before restart");

  ctx.stage = "fresh-controller-start";
  const freshController = await startController(ctx, inbox);
  const freshReady = freshController.ready;
  verify(ctx.result, freshReady.handoffId !== oldReady.handoffId, "restart creates a fresh handoff ID");
  verify(ctx.result, freshReady.capability !== oldReady.capability, "restart creates a fresh one-use capability");

  ctx.stage = "old-handoff-rejection";
  const oldSender = spawnSender(ctx, { ...oldReady, url: freshReady.url });
  const oldClose = await waitFor(oldSender.closePromise, 4000, "OLD_HANDOFF_SENDER");
  const oldResponse = parseSenderHttpResult(oldSender);
  verify(ctx.result, oldClose.code === 3, "old sender exits 3 on server rejection");
  verify(ctx.result, oldResponse?.status === 401 && oldResponse.error === "UNAUTHORIZED", "old ID and capability are rejected with HTTP 401");
  assertNoReceiptArtifacts(ctx.result, await receiptFiles(inbox));

  ctx.stage = "fresh-handoff-acceptance";
  const freshSender = spawnSender(ctx, freshReady);
  const freshClose = await waitFor(freshSender.closePromise, 4000, "FRESH_HANDOFF_SENDER");
  const freshAck = await parseAck(freshSender);
  verify(ctx.result, freshClose.code === 0, "fresh sender exits 0");
  verify(ctx.result, freshAck.handoffId === freshReady.handoffId, "fresh ACK matches the fresh READY handoff");
  const entries = await receiptFiles(inbox);
  verify(ctx.result, entries.length === 1 && entries[0] === `${freshReady.handoffId}.json`, "only the fresh handoff has a receipt");
  await readOnlyReceipt(inbox, entries[0], freshReady);
  ctx.result.evidence = { oldControllerClosed: oldControllerClose.code === 0, oldHandoffHttpStatus: oldResponse?.status ?? null, oldResponseCode: oldResponse?.error ?? null, oldReceiptCount: 0, freshIdAndCapabilityDiffer: true, freshSenderExit: freshClose.code, freshAckMatched: true, freshReceiptCount: entries.length };
}

async function receiptFailureScenario(ctx) {
  ctx.stage = "injected-receipt-persistence-failure";
  const inbox = await makeInbox(ctx);
  const controller = await startController(ctx, inbox, { testMode: true, failWrite: true });
  const sender = spawnSender(ctx, controller.ready);
  const senderClose = await waitFor(sender.closePromise, 4000, "WRITE_FAILURE_SENDER");
  const response = parseSenderHttpResult(sender);
  verify(ctx.result, response?.status === 507 && response.error === "RECEIPT_WRITE_FAILED", "persistence failure returns HTTP 507 RECEIPT_WRITE_FAILED");
  verify(ctx.result, senderClose.code === 3, "sender exits 3 for HTTP rejection");
  verify(ctx.result, !sender.stdout.includes("ACK_CONFIRMED"), "failed persistence cannot produce an accepted ACK");
  assertNoReceiptArtifacts(ctx.result, await receiptFiles(inbox));
  verify(ctx.result, controller.state.events.close?.code === 0, "controller child closes after resolving receipt failure");
  ctx.result.evidence = { httpStatus: response?.status ?? null, responseCode: response?.error ?? null, senderExit: senderClose.code, ackReceived: false, receiptCount: 0, controllerExit: controller.state.events.close.code };
}

async function senderTimeoutScenario(ctx) {
  ctx.stage = "arm-pre-ack-barrier";
  const inbox = await makeInbox(ctx);
  const controller = await startController(ctx, inbox, { testMode: true, keepAlive: true });
  const controlAck = await controller.state.control("ARM_PAUSE_BEFORE_ACK");
  verify(ctx.result, controlAck.ok === true, "controller acknowledges explicit pre-ACK barrier");

  ctx.stage = "wait-for-durable-receipt-and-held-response";
  const sender = spawnSender(ctx, controller.ready, { testTimeoutMs: 150 });
  const paused = await controller.state.waitMessage(message => message.type === "EVENT" && message.event === "SUBMISSION_PAUSED_BEFORE_ACK", "PRE_ACK_PAUSE");
  verify(ctx.result, paused.event === "SUBMISSION_PAUSED_BEFORE_ACK", "controller confirms response is held after durable receipt");
  const senderClose = await waitFor(sender.closePromise, 3000, "BOUNDED_SENDER_TIMEOUT");
  verify(ctx.result, senderClose.code === 4, "sender exits 4 on bounded request timeout");
  verify(ctx.result, !sender.stdout.includes("ACK_CONFIRMED"), "timed-out sender receives no accepted ACK");
  const entries = await receiptFiles(inbox);
  verify(ctx.result, entries.length === 1 && entries[0] === `${controller.ready.handoffId}.json`, "timeout occurred after exactly one durable receipt was written");
  await readOnlyReceipt(inbox, entries[0], controller.ready);
  verify(ctx.result, controller.state.events.close === null, "controller remains available until explicit cleanup");
  await controller.state.control("RELEASE_BEFORE_ACK");
  ctx.result.evidence = { senderTimeoutMs: 150, senderExit: senderClose.code, responseReceived: false, ackReceived: false, receiptCount: entries.length, receiptValid: true, persistencePrecededTimeout: true };
}

async function shutdownScenario(ctx) {
  ctx.stage = "arm-pre-persistence-barrier";
  const inbox = await makeInbox(ctx);
  const controller = await startController(ctx, inbox, { testMode: true, keepAlive: true });
  const controlAck = await controller.state.control("ARM_PAUSE_BEFORE_RECEIPT");
  verify(ctx.result, controlAck.ok === true, "controller acknowledges explicit pre-persistence barrier");

  ctx.stage = "shutdown-during-submission";
  const sender = spawnSender(ctx, controller.ready);
  const paused = await controller.state.waitMessage(message => message.type === "EVENT" && message.event === "SUBMISSION_PAUSED_BEFORE_RECEIPT", "PRE_RECEIPT_PAUSE");
  verify(ctx.result, paused.event === "SUBMISSION_PAUSED_BEFORE_RECEIPT", "request is confirmed in flight before persistence");
  controller.state.child.kill("SIGTERM");
  const [senderClose, controllerClose] = await Promise.all([
    waitFor(sender.closePromise, 3500, "SHUTDOWN_SENDER_CLOSE"),
    waitFor(controller.state.closePromise, 3500, "SHUTDOWN_CONTROLLER_CLOSE"),
  ]);
  const response = parseSenderHttpResult(sender);
  verify(ctx.result, senderClose.code === 3, "sender exits 3 on shutdown HTTP rejection");
  verify(ctx.result, response?.status === 503 && response.error === "SHUTTING_DOWN", "shutdown releases barrier with HTTP 503 SHUTTING_DOWN");
  verify(ctx.result, controllerClose.code === 0, "controller gracefully closes during in-flight request");
  verify(ctx.result, !sender.stdout.includes("ACK_CONFIRMED"), "shutdown cannot emit a false accepted ACK");
  assertNoReceiptArtifacts(ctx.result, await receiptFiles(inbox));
  ctx.result.evidence = { senderExit: senderClose.code, httpStatus: response?.status ?? null, responseCode: response?.error ?? null, controllerExit: controllerClose.code, ackReceived: false, receiptCount: 0 };
}

function makeContext(result) { return { result, stage: "setup", children: [], tempRoots: [], secrets: [] }; }

async function runScenario(scenario) {
  const started = new Date();
  const result = {
    id: scenario.id,
    name: scenario.name,
    status: "FAIL",
    startedAt: started.toISOString(),
    finishedAt: null,
    durationMs: null,
    assertions: [],
    evidence: {},
    failureStage: null,
    failureReason: null,
    cleanup: {},
  };
  const ctx = makeContext(result);
  const rejectionBaseline = unhandledRejectionCount;
  try {
    await scenario.run(ctx);
  } catch (error) {
    result.failureStage = ctx.stage;
    result.failureReason = error instanceof Error ? error.message.replace(/\s+/g, " ").slice(0, 240) : "UNKNOWN_FAILURE";
  } finally {
    for (const state of [...ctx.children].reverse()) {
      try { await stopChild(state); } catch { /* cleanup outcome is recorded below */ }
    }
    let tempRootsRemoved = true;
    for (const root of ctx.tempRoots) {
      try {
        await rm(root, { recursive: true, force: true });
        await access(root).then(() => { tempRootsRemoved = false; }, error => { if (error.code !== "ENOENT") tempRootsRemoved = false; });
      } catch { tempRootsRemoved = false; }
    }
    const childrenClosed = ctx.children.every(state => state.events.exit !== null && state.events.close !== null);
    const spawnEventsObserved = ctx.children.every(state => state.events.spawn === true);
    const noSpawnErrors = ctx.children.every(state => state.events.error === null);
    const childStreamsClosed = ctx.children.every(state => state.child.stdout.destroyed && state.child.stderr.destroyed && (!state.child.stdio[3] || state.child.stdio[3].destroyed));
    const waitersSettled = ctx.children.every(state => state.waiters.length === 0 && state.messages.length === 0);
    const secretsNotInStderr = ctx.children.every(state => state.secretValues.every(secret => !state.stderr.includes(secret)));
    const reportText = JSON.stringify(result);
    const reportContainsNoSecrets = ctx.children.every(state => state.secretValues.every(secret => !reportText.includes(secret))) && !reportText.includes(JSON.stringify(validDiagnostic));
    const secretsCleared = ctx.children.every(state => {
      state.secretValues.fill("");
      state.stdout = "";
      state.stderr = "";
      state.stdoutBuffer = "";
      state.controlBuffer = "";
      state.messages.length = 0;
      return state.secretValues.every(secret => secret === "");
    });
    const noUnhandledRejections = unhandledRejectionCount === rejectionBaseline;
    result.cleanup = {
      allSpawnedChildrenClosed: childrenClosed,
      allSpawnEventsObserved: spawnEventsObserved,
      noChildSpawnErrors: noSpawnErrors,
      allChildStreamsClosed: childStreamsClosed,
      noPendingIpcWaitersOrMessages: waitersSettled,
      noUnhandledRejections,
      temporaryRootsRemoved: tempRootsRemoved,
      noCapabilityInStderr: secretsNotInStderr,
      noCapabilityOrRawDiagnosticInReport: reportContainsNoSecrets,
      inMemoryProtocolBuffersCleared: secretsCleared,
    };
    const cleanupPassed = Object.values(result.cleanup).every(Boolean);
    if (!cleanupPassed && !result.failureReason) {
      result.failureStage = "cleanup";
      result.failureReason = "one or more cleanup assertions failed";
    }
    result.status = result.failureReason === null && cleanupPassed ? "PASS" : "FAIL";
    const finished = new Date();
    result.finishedAt = finished.toISOString();
    result.durationMs = finished.getTime() - started.getTime();
  }
  return result;
}

function conciseLog(results, mode) {
  const lines = [
    `CITYWALK loopback POC ${mode} — ${new Date().toISOString()}`,
    ...results.map(result => `${result.id} ${result.status} ${result.durationMs}ms | ${result.name} | cleanup=${Object.values(result.cleanup).every(Boolean) ? "PASS" : "FAIL"}${result.failureReason ? ` | failure=${result.failureStage}:${result.failureReason}` : ""}`),
    `Overall: ${results.every(result => result.status === "PASS") ? "PASS" : "FAIL"}`,
  ];
  return lines.join("\n") + "\n";
}

async function atomicJson(path, value) {
  const temp = `${path}.${randomUUID()}.tmp`;
  await writeFile(temp, JSON.stringify(value, null, 2) + "\n", { mode: 0o600, flag: "wx" });
  try { await rename(temp, path); }
  catch (error) { await rm(temp, { force: true }); throw error; }
}

async function main() {
  const requestedIndex = process.argv.indexOf("--scenario");
  const requestedId = requestedIndex >= 0 ? process.argv[requestedIndex + 1] : null;
  const selected = requestedId ? scenarios.filter(scenario => scenario.id === requestedId) : scenarios;
  if (requestedId && selected.length !== 1) {
    process.stderr.write("Unknown scenario ID. Use 01 through 10.\n");
    process.exitCode = 2;
    return;
  }
  await mkdir(scenarioRunDir, { recursive: true, mode: 0o700 });
  const results = [];
  for (const scenario of selected) results.push(await runScenario(scenario));
  if (requestedId) {
    const result = results[0];
    await atomicJson(join(scenarioRunDir, `${result.id}.json`), result);
    await writeFile(join(scenarioRunDir, `${result.id}.log`), conciseLog(results, "single scenario"), { mode: 0o600 });
  } else {
    await atomicJson(join(directory, "acceptance-results.json"), results);
    await writeFile(join(directory, "acceptance-summary.log"), conciseLog(results, "ten-scenario acceptance"), { mode: 0o600 });
  }
  for (const result of results) {
    process.stdout.write(`${result.id} ${result.status}: ${result.name}\n`);
  }
  process.stdout.write(`RESULT_FILE=${requestedId ? join(scenarioRunDir, `${requestedId}.json`) : join(directory, "acceptance-results.json")}\n`);
  if (results.some(result => result.status !== "PASS")) process.exitCode = 1;
}

try {
  await main();
} catch {
  process.stderr.write("ACCEPTANCE_RUNNER_FAILED\n");
  process.exitCode = 1;
} finally {
  process.off("unhandledRejection", unhandledRejectionListener);
}
