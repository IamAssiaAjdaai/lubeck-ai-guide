let raw="";
for await (const chunk of process.stdin) { raw+=chunk; if(raw.length>4096) process.exit(2); }
try {
 const diagnostic=JSON.parse(raw.trim().replace(/^CITYWALK baseline\s+/,""));
 const {handoffId,url,capability}=JSON.parse(process.env.CITYWALK_HANDOFF);
 const testMode = process.argv.includes("--poc-test-mode") && process.env.CITYWALK_POC_TEST_MODE === "1";
 const requestedTimeout = Number(process.env.CITYWALK_POC_TEST_TIMEOUT_MS);
 const hasTestTimeout = Object.hasOwn(process.env, "CITYWALK_POC_TEST_TIMEOUT_MS");
 if (testMode && hasTestTimeout && (!Number.isInteger(requestedTimeout) || requestedTimeout < 25 || requestedTimeout > 2000)) {
  console.error("INVALID_TEST_TIMEOUT");
  process.exit(2);
 }
 const timeoutMs = testMode && hasTestTimeout ? requestedTimeout : 5000;
 const response=await fetch(url+"/handoff",{method:"POST",headers:{"content-type":"application/json","x-citywalk-handoff-id":handoffId,authorization:"Bearer "+capability},body:JSON.stringify(diagnostic),signal:AbortSignal.timeout(timeoutMs)});
 const body=await response.json();
 if(response.status!==200||body.ack!=="ACCEPTED"||body.handoffId!==handoffId) {
  const safeErrors = ["DUPLICATE", "EXPIRED", "UNAUTHORIZED", "MALFORMED", "RECEIPT_WRITE_FAILED", "SHUTTING_DOWN", "NOT_FOUND"];
  console.error(JSON.stringify({sender:"HTTP_REJECTED",status:response.status,error:safeErrors.includes(body.error)?body.error:"OTHER"}));
  process.exit(3);
 }
 console.log(JSON.stringify({sender:"ACK_CONFIRMED",handoffId:body.handoffId}));
} catch { console.error("HANDOFF_FAILED"); process.exit(4); }
