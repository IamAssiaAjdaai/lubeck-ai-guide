import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { start } from "./loopback-controller.mjs";

const senderPath = new URL("./loopback-sender.mjs", import.meta.url).pathname;
const diagnostic = {
  checkedAt: new Date().toISOString(),
  session1Http: 200, session2Http: 200, savedWalksHttp: 200,
  authenticated: "PASS", continuity: "PASS", savedWalkAccess: "PASS",
  sessionFreshness: "PASS", sessionExpiry: "PASS",
  savedWalksAttempted: true, savedWalksOutcome: "HTTP_RESPONSE", failureStage: null,
};
const spawnSender = handoff => new Promise((resolve, reject) => {
  const child = spawn(process.execPath, [senderPath], {
    env: { ...process.env, CITYWALK_HANDOFF: JSON.stringify(handoff) },
    stdio: ["pipe", "pipe", "pipe"],
  });
  let stdout = "", stderr = "";
  child.stdout.on("data", chunk => stdout += chunk);
  child.stderr.on("data", chunk => stderr += chunk);
  child.once("error", reject);
  child.once("close", (code, signal) => resolve({code, signal, stdout, stderr, pid:child.pid, exited:true}));
  child.stdin.end(JSON.stringify(diagnostic));
});
const auth = controller => ({
  handoffId: controller.handoffId,
  url: controller.url,
  capability: controller.capability,
});

test("restart rejects old capability and accepts only fresh READY handoff", async t => {
  const root = await mkdtemp(join(tmpdir(), "citywalk-restart-proof-"));
  const results = [];
  t.after(() => rm(root, {recursive:true, force:true}));

  for (let run = 1; run <= 5; run++) {
    const inbox = join(root, String(run));
    const first = await start({inbox});
    const oldReady = await fetch(first.url + "/ready").then(r => r.json());
    const oldAuth = auth(first);
    assert.equal(oldReady.state, "READY");
    await first.close();

    const fresh = await start({inbox});
    const freshReady = await fetch(fresh.url + "/ready").then(r => r.json());
    assert.equal(freshReady.state, "READY");
    assert.notEqual(freshReady.handoffId, oldReady.handoffId);
    assert.notEqual(fresh.capability, oldAuth.capability);

    const oldSenderPromise = spawnSender({...oldAuth, url:fresh.url});
    const oldResponse = await fetch(fresh.url + "/handoff", {
      method:"POST",
      headers:{"content-type":"application/json","x-citywalk-handoff-id":oldAuth.handoffId,authorization:"Bearer "+oldAuth.capability},
      body:JSON.stringify(diagnostic),
    });
    const oldBody = await oldResponse.json();
    const oldSender = await oldSenderPromise;
    assert.equal(oldResponse.status, 401);
    assert.equal(oldBody.error, "UNAUTHORIZED");
    assert.equal(oldSender.code, 3);
    assert.equal(oldSender.exited, true);
    assert.doesNotMatch(oldSender.stdout, /ACK_CONFIRMED/);
    assert.deepEqual(await readdir(inbox), []);

    const freshSenderPromise = spawnSender(auth(fresh));
    const completion = await fresh.waitForReceipt();
    const freshSender = await freshSenderPromise;
    assert.equal(completion.ok, true);
    assert.equal(freshSender.code, 0);
    const ack = JSON.parse(freshSender.stdout);
    assert.equal(ack.sender, "ACK_CONFIRMED");
    assert.equal(ack.handoffId, freshReady.handoffId);
    assert.equal(completion.receipt.handoffId, freshReady.handoffId);
    const saved = JSON.parse(await readFile(join(inbox, freshReady.handoffId + ".json"), "utf8"));
    assert.deepEqual(saved, completion.receipt);
    assert.deepEqual(await readdir(inbox), [freshReady.handoffId + ".json"]);

    results.push({
      run,
      oldHandoffId: "redacted",
      freshHandoffId: "redacted",
      oldStatus: oldResponse.status,
      oldSenderExit: oldSender.code,
      oldReceiptExists: false,
      oldAck: false,
      freshStatus: 200,
      freshSenderExit: freshSender.code,
      freshReceiptValid: true,
      ackMatchesFreshId: ack.handoffId === freshReady.handoffId,
      childExitEventsObserved: oldSender.exited && freshSender.exited,
      cleanup: "PASS",
    });
    await fresh.close();
  }
  console.log("RESTART_TEST_RESULTS " + JSON.stringify(results));
});
