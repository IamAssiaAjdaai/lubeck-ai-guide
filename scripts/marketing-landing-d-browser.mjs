import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
const base='http://127.0.0.1:3188', out=path.resolve('docs/design/marketing-saas/landing-d/qa');
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
const checks=[], errors=[], attempted=[];
function check(condition,label){assert.ok(condition,label);checks.push(label);console.log('PASS',label)}
try {
 for(const width of [1440,1024,768,390,375]){
  const context=await browser.newContext({viewport:{width,height:width>900?1000:width>600?1024:844},reducedMotion:'reduce'});
  await context.route('**/*',route=>{const u=new URL(route.request().url());if(u.hostname!=='127.0.0.1'){attempted.push(route.request().url());return route.abort();}return route.continue();});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  const api=[];page.on('request',r=>{if(new URL(r.url()).pathname.startsWith('/api/'))api.push(r.url())});
  await page.goto(base+'/design/landing-d');await page.evaluate(()=>document.fonts.ready);await page.locator('.d-owner-art').waitFor();await page.locator('img').evaluateAll(async imgs=>{await Promise.all(imgs.map(async img=>{img.loading='eager';await img.decode();}));});
  await page.keyboard.press('Tab');check(await page.getByRole('link',{name:'Zum Inhalt',exact:true}).evaluate(el=>el===document.activeElement),`skip link keyboard access ${width}`);await page.keyboard.press('Enter');check(await page.locator('#inhalt').evaluate(el=>el===document.activeElement),`skip link focuses main ${width}`);await page.evaluate(()=>scrollTo(0,0));
  check(await page.locator('h1').count()===1,`one clear hero heading ${width}`);
  check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`no horizontal overflow ${width}`);
  const cta=await page.locator('.d-hero .d-button').boundingBox();check(cta && cta.y+cta.height < (width>900?1000:width>600?1024:844),`primary hero CTA in initial viewport ${width}`);
  check(await page.locator('img').evaluateAll(imgs=>imgs.every(i=>i.complete&&i.naturalWidth>0)),`local image assets loaded ${width}`);
  await page.screenshot({path:path.join(out,`hero-${width}.png`)});
  await page.screenshot({path:path.join(out,`landing-${width}.png`),fullPage:true});
  await page.addScriptTag({path:path.resolve('node_modules/axe-core/axe.min.js')});
  const axe=await page.evaluate(async()=>window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}}));
  await fs.writeFile(path.join(out,`axe-${width}.json`),JSON.stringify({violations:axe.violations,incomplete:axe.incomplete},null,2));
  check(axe.violations.length===0,`automated accessibility ${width}`);
  await page.locator('.d-product-shot').screenshot({path:path.join(out,`product-${width}.png`)});
  await page.locator('.d-demo-section').screenshot({path:path.join(out,`demo-${width}.png`)});
  if(width<=900){
   await page.getByRole('button',{name:'Menü öffnen'}).click();check(await page.getByRole('navigation',{name:'Mobile Hauptnavigation',exact:true}).isVisible(),`mobile menu opens ${width}`);
   await page.getByRole('navigation',{name:'Mobile Hauptnavigation',exact:true}).getByRole('link',{name:'FAQ',exact:true}).focus();await page.keyboard.press('Escape');
   check(await page.getByRole('button',{name:'Menü öffnen'}).evaluate(el=>el===document.activeElement),`menu Escape returns focus ${width}`);
   await page.getByRole('button',{name:'Menü öffnen'}).click();await page.getByRole('navigation',{name:'Mobile Hauptnavigation',exact:true}).getByRole('link',{name:'FAQ',exact:true}).click();
   check(await page.getByRole('button',{name:'Menü öffnen'}).getAttribute('aria-expanded')==='false',`menu destination closes menu ${width}`);
  }
  await page.getByRole('button',{name:'Prüfen & bearbeiten',exact:true}).click();check((await page.locator('.d-product-shot img').getAttribute('src')).includes('review'),`real product screenshot selector ${width}`);
  await page.getByRole('button',{name:'Handwerk',exact:true}).click();check(await page.getByRole('heading',{name:'Dein Handwerk verdient gute Worte.'}).isVisible(),`industry example changes ${width}`);
  await page.locator('#faq summary').first().click();check(await page.locator('#faq details').first().getAttribute('open')!==null,`FAQ disclosure ${width}`);
  const demo=page.locator('.d-demo-wrap');await demo.getByRole('tab',{name:'3 Posts',exact:true}).click();
  const editor=demo.locator('textarea').first();const text=await editor.inputValue();await editor.fill(text+' Lokale redaktionelle Prüfung.');
  await demo.getByRole('tab',{name:'Prüfen & exportieren',exact:true}).click();const download=demo.getByRole('button',{name:'Beispiel als Markdown herunterladen'});
  check(await download.isDisabled(),`demo export requires review ${width}`);
  await demo.getByRole('checkbox').check();const waiting=page.waitForEvent('download');await download.click();const file=await waiting;const bytes=await fs.readFile(await file.path(),'utf8');
  check(bytes.includes('FIKTIVES BEISPIEL')&&bytes.includes('Lokale redaktionelle Prüfung.'),`real contract Markdown includes edit and fictional label ${width}`);
  if(width===1440)await fs.writeFile(path.join(out,'example-export.md'),bytes);
  await demo.getByRole('tab',{name:'3 Posts',exact:true}).click();await editor.fill(text);await demo.getByRole('tab',{name:'Prüfen & exportieren',exact:true}).click();
  check(await demo.getByRole('checkbox').isChecked()===false,`editing invalidates demo review ${width}`);
  const firstTab=demo.getByRole('tab',{name:'3 Posts',exact:true});await firstTab.focus();await page.keyboard.press('End');check(await demo.getByRole('tab',{name:'Prüfen & exportieren',exact:true}).evaluate(el=>el===document.activeElement),`keyboard Pack tabs ${width}`);
  check(await page.locator('input[type=email], form').count()===0,`no signup lead capture or checkout ${width}`);
  check(api.length===0,`zero API requests ${width}`);
  await context.close();
 }
 check(errors.length===0,'zero browser JavaScript errors');check(attempted.length===0,'zero external requests');
 const context=await browser.newContext({viewport:{width:1440,height:1000}});const page=await context.newPage();await page.goto(base+'/');await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:path.join(out,'green-b-hero-1440.png')});await page.screenshot({path:path.join(out,'green-b-full-1440.png'),fullPage:true});
 check(await page.locator('h1').innerText().then(t=>t.includes('Dein Unternehmen kennt sich aus')),'original Green B route retained');
 const denied=await page.request.get(base+'/api/health');check(denied.status()===403,'preview server rejects API requests');
 await context.close();
 await fs.writeFile(path.join(out,'RESULTS.json'),JSON.stringify({status:'PASS',checks,errors,attemptedExternalRequests:attempted,widths:[1440,1024,768,390,375],providerRequests:0},null,2));console.log('LANDING_D_PASS',checks.length);
}finally{await browser.close()}
