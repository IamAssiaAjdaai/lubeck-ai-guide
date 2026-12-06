let raw="";
for await (const chunk of process.stdin) { raw+=chunk; if(raw.length>4096) process.exit(2); }
try {
 const diagnostic=JSON.parse(raw.trim().replace(/^CITYWALK baseline\s+/,""));
 const {handoffId,url,capability}=JSON.parse(process.env.CITYWALK_HANDOFF);
 const response=await fetch(url+"/handoff",{method:"POST",headers:{"content-type":"application/json","x-citywalk-handoff-id":handoffId,authorization:"Bearer "+capability},body:JSON.stringify(diagnostic),signal:AbortSignal.timeout(5000)});
 const body=await response.json();
 if(response.status!==200||body.ack!=="ACCEPTED"||body.handoffId!==handoffId) process.exit(3);
 console.log(JSON.stringify({sender:"ACK_CONFIRMED",handoffId:body.handoffId}));
} catch { console.error("HANDOFF_FAILED"); process.exit(4); }
