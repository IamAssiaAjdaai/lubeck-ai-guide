import { createServer } from "node:http";
import { randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { mkdir, open, rename, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";

const statuses = ["session1Http", "session2Http", "savedWalksHttp"];
const checks = ["authenticated", "continuity", "savedWalkAccess", "sessionFreshness", "sessionExpiry"];
const outcomes = ["SKIPPED", "HTTP_RESPONSE", "TIMEOUT", "ABORTED", "FETCH_REJECTED", "UNEXPECTED_ERROR"];
const checkValues = ["PASS", "FAIL", "NOT_CHECKED", "INVALID_TIMESTAMP", "FUTURE_TIMESTAMP", "STALE", "EXPIRED", "NEAR_EXPIRY"];
const stages = [null, "SESSION_1", "SESSION_2", "SESSION_VALIDATION", "SAVED_WALKS"];
const keys = ["checkedAt", ...statuses, ...checks, "savedWalksAttempted", "savedWalksOutcome", "failureStage"];
const pass = d => statuses.every(k => d[k] === 200) && checks.every(k => d[k] === "PASS") &&
  d.savedWalksAttempted && d.savedWalksOutcome === "HTTP_RESPONSE" && d.failureStage === null;

export function validateDiagnostic(d) {
  if (!d || typeof d !== "object" || Array.isArray(d) ||
      Object.keys(d).length !== keys.length || !keys.every(k => Object.hasOwn(d, k)) ||
      !Number.isFinite(Date.parse(d.checkedAt)) ||
      !statuses.every(k => Number.isInteger(d[k]) && d[k] >= 100 && d[k] <= 599) ||
      !checks.every(k => checkValues.includes(d[k])) ||
      typeof d.savedWalksAttempted !== "boolean" ||
      !outcomes.includes(d.savedWalksOutcome) || !stages.includes(d.failureStage)) throw Error("INVALID_DIAGNOSTIC");
  return Object.fromEntries(keys.map(k => [k, d[k]]));
}

export async function start({
  inbox = join(tmpdir(), "citywalk-handoff-" + randomUUID()),
  ttlMs = 120000,
  failReceiptWrite = false,
  testHooks,
} = {}) {
  await mkdir(inbox, { recursive: true, mode: 0o700 });
  const capability = randomBytes(32).toString("base64url");
  const handoffId = randomUUID();
  const expiresAt = Date.now() + ttlMs;
  let consumed = false;
  let shuttingDown = false;
  let resolveReceipt;
  const receiptPromise = new Promise(resolve => { resolveReceipt = resolve; });
  const server = createServer(async (req, res) => {
    const reply = (status, body) => { res.writeHead(status, {"content-type":"application/json","cache-control":"no-store"}); res.end(JSON.stringify(body)); };
    if (req.method === "GET" && req.url === "/ready") return reply(200,{state:"READY",handoffId,expiresAt});
    if (req.method !== "POST" || req.url !== "/handoff") return reply(404,{error:"NOT_FOUND"});
    if (consumed) return reply(409,{error:"DUPLICATE"});
    if (Date.now() >= expiresAt) return reply(410,{error:"EXPIRED"});
    const gotId=req.headers["x-citywalk-handoff-id"], gotCap=req.headers.authorization?.replace(/^Bearer /,"") ?? "";
    const a=Buffer.from(gotCap), b=Buffer.from(capability);
    if (gotId !== handoffId || a.length !== b.length || !timingSafeEqual(a,b)) return reply(401,{error:"UNAUTHORIZED"});
    let raw="";
    try {
      for await (const chunk of req) { raw += chunk; if (raw.length > 4096) throw Error(); }
    } catch { return reply(413,{error:"MALFORMED"}); }
    let diagnostic;
    try { diagnostic=validateDiagnostic(JSON.parse(raw)); } catch { return reply(400,{error:"MALFORMED"}); }
    consumed=true;
    const receipt={handoffId,receivedAt:new Date().toISOString(),diagnostic};
    const final=join(inbox,handoffId+".json"), temp=join(inbox,"."+handoffId+".tmp");
    try {
      if (testHooks?.beforeReceiptWrite) await testHooks.beforeReceiptWrite();
      if (testHooks && shuttingDown) return reply(503,{error:"SHUTTING_DOWN"});
      if(failReceiptWrite) throw Error("WRITE_FAILED");
      const handle=await open(temp,"wx",0o600);
      try { await handle.writeFile(JSON.stringify(receipt)+"\n"); await handle.sync(); } finally { await handle.close(); }
      await rename(temp,final);
      const verifyHandle=await open(final,"r");
      let verified;
      try { verified=JSON.parse(await verifyHandle.readFile("utf8")); }
      finally { await verifyHandle.close(); }
      if (verified.handoffId !== handoffId || JSON.stringify(verified) !== JSON.stringify(receipt)) throw Error("VERIFY_FAILED");
      resolveReceipt({ok:true,receipt});
      if (testHooks?.beforeAck) await testHooks.beforeAck();
      if (testHooks && shuttingDown) return reply(503,{error:"SHUTTING_DOWN"});
      return reply(200,{ack:"ACCEPTED",handoffId});
    } catch {
      await rm(temp,{force:true});
      consumed=false;
      resolveReceipt({ok:false,error:"RECEIPT_WRITE_FAILED"});
      return reply(507,{error:"RECEIPT_WRITE_FAILED"});
    }
  });
  await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve);});
  const address=server.address();
  return {handoffId,capability,expiresAt,url:"http://127.0.0.1:"+address.port,
    ready:{state:"READY",handoffId,expiresAt,listener:address.address},
    waitForReceipt:()=>receiptPromise,
    close:()=>{
      if (testHooks) shuttingDown = true;
      testHooks?.releaseWaiters?.();
      return new Promise(resolve=>server.close(resolve));
    }};
}
