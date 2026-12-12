import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { chromium } from 'playwright';
const checks=[];
const env={PATH:process.env.PATH,HOME:process.env.HOME};
async function server(config,port,run){
 const child=spawn(process.execPath,['node_modules/vite/bin/vite.js','--config',config,'--port',String(port)],{env,stdio:'ignore'});
 try{
  let ready=false;
  for(let i=0;i<100;i++){try{await fetch(`http://127.0.0.1:${port}/`);ready=true;break}catch{await new Promise(r=>setTimeout(r,100))}}
  assert.ok(ready,'local test server ready');await run(`http://127.0.0.1:${port}`);
 }finally{child.kill('SIGTERM');await new Promise(r=>child.once('exit',r))}
}
await server('apps/marketing-saas/vite.landing-d2.config.ts',3200,async base=>{
 for(const route of ['/design/landing-d2','/landing-d2.html','/design/landing-d2?MARKETING_LANDING_D2_PREVIEW=1']){assert.equal((await fetch(base+route)).status,404);checks.push(`default-off dedicated preview ${route}`)}
 assert.equal((await fetch(base+'/api/health')).status,403);checks.push('API unavailable with gate off');
});
await server('apps/marketing-saas/vite.config.ts',3201,async base=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{const page=await browser.newPage();await page.goto(base+'/landing-d2.html');await page.getByRole('heading',{name:'Designvorschau deaktiviert'}).waitFor();assert.equal(await page.locator('.d2-page').count(),0);checks.push('ordinary Vite server cannot activate Direction D2');}finally{await browser.close()}
});
await fs.writeFile('docs/design/marketing-saas/landing-d2/qa/DEFAULT-OFF.json',JSON.stringify({status:'PASS',checks},null,2));console.log('DEFAULT_OFF_PASS',checks.length);
