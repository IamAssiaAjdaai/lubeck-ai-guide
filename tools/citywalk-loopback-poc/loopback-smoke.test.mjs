import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {mkdtemp,readdir,readFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
const dir=new URL(".",import.meta.url).pathname;
const controllerPath=join(dir,"controller-child.mjs"),senderPath=join(dir,"loopback-sender.mjs");
const diagnostic={checkedAt:new Date().toISOString(),session1Http:200,session2Http:200,savedWalksHttp:200,authenticated:"PASS",continuity:"PASS",savedWalkAccess:"PASS",sessionFreshness:"PASS",sessionExpiry:"PASS",savedWalksAttempted:true,savedWalksOutcome:"HTTP_RESPONSE",failureStage:null};
function spawnTracked(path,args,env){
 const child=spawn(process.execPath,[path,...args],{env:{...process.env,...env},stdio:["pipe","pipe","pipe"]});
 const state={child,stdout:"",stderr:"",events:{spawn:false,error:null,exit:null,close:null}};
 let resolveClose, rejectError;
 state.closePromise=new Promise((resolve,reject)=>{resolveClose=resolve;rejectError=reject;});
 child.once("spawn",()=>state.events.spawn=true);
 child.once("error",e=>{state.events.error=e.code??"ERROR";rejectError(e);});
 child.once("exit",(code,signal)=>state.events.exit={code,signal});
 child.once("close",(code,signal)=>{state.events.close={code,signal};resolveClose(state.events.close);});
 child.stdout.on("data",x=>state.stdout+=x);
 child.stderr.on("data",x=>state.stderr+=x);
 return state;
}
async function stopChild(state,signal="SIGTERM"){
 if(!state)return;
 if(!state.events.close) state.child.kill(signal);
 if(!state.events.close) await Promise.race([state.closePromise,new Promise(resolve=>setTimeout(resolve,3000))]);
 if(!state.events.close) {state.child.kill("SIGKILL");await state.closePromise;}
}
test("standalone controller and sender child smoke",async t=>{const inbox=await mkdtemp(join(tmpdir(),"cw-child-smoke-"));const c=spawnTracked(controllerPath,[],{CITYWALK_INBOX:inbox});let buffer="";const readyP=new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error("READY timeout")),3000);c.child.stdout.on("data",chunk=>{buffer+=chunk;const i=buffer.indexOf("\n");if(i>=0){clearTimeout(timer);resolve(JSON.parse(buffer.slice(0,i)));}});});let s;
try{const ready=await readyP;assert.equal(ready.type,"READY");assert.equal(ready.listener,"127.0.0.1");s=spawnTracked(senderPath,[],{CITYWALK_HANDOFF:JSON.stringify(ready)});s.child.stdin.end(JSON.stringify(diagnostic));const senderExit=await s.closePromise;assert.equal(senderExit.code,0);const ack=JSON.parse(s.stdout.trim());assert.equal(ack.handoffId,ready.handoffId);const receiptPath=join(inbox,ready.handoffId+".json");const receipt=JSON.parse(await readFile(receiptPath,"utf8"));assert.equal(receipt.handoffId,ready.handoffId);await stopChild(c);const controllerExit=c.events.close;assert.equal(controllerExit.code,0);assert.equal(c.events.spawn,true);assert.ok(c.events.exit);assert.ok(c.events.close);assert.equal(s.events.spawn,true);assert.ok(s.events.exit);assert.ok(s.events.close);assert.deepEqual(await readdir(inbox),[ready.handoffId+".json"]);console.log(JSON.stringify({senderStdout:"ACK_CONFIRMED line captured",senderStderr:s.stderr||"",ready:{type:ready.type,listener:ready.listener,handoffId:"redacted"},ack:{received:true,handoffIdMatches:ack.handoffId===ready.handoffId},receiptPath,controllerEvents:c.events,senderEvents:s.events}));}finally{await stopChild(s);await stopChild(c);await rm(inbox,{recursive:true,force:true});}});
