import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
const base='http://127.0.0.1:3198',out='docs/design/marketing-saas/landing-d2/qa';await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true}),checks=[],errors=[],external=[],api=[];
const check=(v,label)=>{assert.ok(v,label);checks.push(label);console.log('PASS',label)};
try{
 for(const width of [1440,1024,768,390,375]){
  const context=await browser.newContext({viewport:{width,height:width>900?1000:width>600?1024:844},reducedMotion:'reduce'});
  await context.route('**/*',route=>{const url=new URL(route.request().url());if(url.hostname!=='127.0.0.1'){external.push(url.href);return route.abort();}if(url.pathname.startsWith('/api/'))api.push(url.href);return route.continue();});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'/design/landing-d2');await page.evaluate(()=>document.fonts.ready);
  await page.locator('img').evaluateAll(async imgs=>Promise.all(imgs.map(async img=>{img.loading='eager';await img.decode()})));
  await page.keyboard.press('Tab');check(await page.getByRole('link',{name:'Zum Inhalt',exact:true}).evaluate(el=>el===document.activeElement),`skip link keyboard ${width}`);await page.keyboard.press('Enter');check(await page.locator('main').evaluate(el=>el===document.activeElement),`main focus ${width}`);await page.locator('main').evaluate(el=>el.blur());await page.evaluate(()=>scrollTo(0,0));
  check(await page.locator('h1').count()===1,`single hero heading ${width}`);
  check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`no horizontal overflow ${width}`);
  const action=await page.locator('.d2-hero-copy .d2-button').first().boundingBox();check(action&&action.y+action.height<(width>900?1000:width>600?1024:844),`hero CTA above fold ${width}`);
  check(await page.locator('img').evaluateAll(imgs=>imgs.every(i=>i.complete&&i.naturalWidth>0)),`all local images loaded ${width}`);
  check(await page.locator('.d2-feature-grid article').count()===4,`four feature cards ${width}`);check(await page.locator('.d2-category-grid button').count()===6,`six category photos ${width}`);
  await page.screenshot({path:`${out}/viewport-${width}.png`});await page.screenshot({path:`${out}/full-${width}.png`,fullPage:true});
  for(const section of ['header','hero','benefits','workflow','features','categories','faq','closing','footer'])await page.locator(`[data-section="${section}"]`).screenshot({path:`${out}/${section}-${width}.png`});
  await page.addScriptTag({path:path.resolve('node_modules/axe-core/axe.min.js')});let axe=await page.evaluate(()=>window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}}));await fs.writeFile(`${out}/axe-${width}.json`,JSON.stringify({violations:axe.violations,incomplete:axe.incomplete},null,2));check(axe.violations.length===0,`page axe ${width}`);
  if(width<=900){await page.getByRole('button',{name:'Menü öffnen'}).click();check(await page.getByRole('navigation',{name:'Mobile Hauptnavigation',exact:true}).isVisible(),`menu opens ${width}`);await page.getByRole('navigation',{name:'Mobile Hauptnavigation',exact:true}).getByRole('link',{name:'FAQ',exact:true}).focus();await page.keyboard.press('Escape');check(await page.getByRole('button',{name:'Menü öffnen'}).evaluate(el=>el===document.activeElement),`menu Escape focus ${width}`);await page.getByRole('button',{name:'Menü öffnen'}).click();await page.getByRole('navigation',{name:'Mobile Hauptnavigation',exact:true}).getByRole('link',{name:'FAQ',exact:true}).click();check(await page.getByRole('button',{name:'Menü öffnen'}).getAttribute('aria-expanded')==='false',`menu link closes ${width}`);}
  await page.locator('.d2-category-grid').getByRole('button',{name:/Handwerk/}).click();check(await page.locator('.d2-category-caption').innerText().then(t=>t.includes('Deine Arbeitsweise')),`category interaction ${width}`);
  await page.locator('#faq summary').first().click();check(await page.locator('#faq details').first().getAttribute('open')!==null,`FAQ opens ${width}`);
  const open=page.locator('.d2-hero-copy').getByRole('button',{name:'Demo ansehen',exact:true});await open.click();const dialog=page.getByRole('dialog');check(await dialog.isVisible(),`demo opens ${width}`);check(await page.getByRole('button',{name:'Demo schließen'}).evaluate(el=>el===document.activeElement),`dialog initial focus ${width}`);
  await dialog.screenshot({path:`${out}/demo-${width}.png`});
  check(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth),`no demo overflow ${width}`);
  const editor=dialog.locator('textarea').first(),original=await editor.inputValue();await editor.fill(original+' Lokaler D2-Redaktionstest.');await dialog.getByRole('tab',{name:'Prüfen & exportieren',exact:true}).click();const download=dialog.getByRole('button',{name:'Beispiel als Markdown herunterladen'});check(await download.isDisabled(),`export review required ${width}`);await dialog.getByRole('checkbox').check();const wait=page.waitForEvent('download');await download.click();const exported=await wait;const markdown=await fs.readFile(await exported.path(),'utf8');check(markdown.includes('FIKTIVES BEISPIEL')&&markdown.includes('Lokaler D2-Redaktionstest.'),`contract export contains edit and synthetic label ${width}`);if(width===1440)await fs.writeFile(`${out}/example-export.md`,markdown);
  await dialog.getByRole('tab',{name:'3 Posts',exact:true}).click();await editor.fill(original);await dialog.getByRole('tab',{name:'Prüfen & exportieren',exact:true}).click();check(await dialog.getByRole('checkbox').isChecked()===false,`editing invalidates review ${width}`);
  await dialog.getByRole('tab',{name:'3 Posts',exact:true}).focus();await page.keyboard.press('End');check(await dialog.getByRole('tab',{name:'Prüfen & exportieren',exact:true}).evaluate(el=>el===document.activeElement),`Pack keyboard tabs ${width}`);
  axe=await page.evaluate(()=>window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}}));await fs.writeFile(`${out}/demo-axe-${width}.json`,JSON.stringify({violations:axe.violations,incomplete:axe.incomplete},null,2));check(axe.violations.length===0,`demo axe ${width}`);
  await page.keyboard.press('Escape');check(!await dialog.isVisible(),`dialog Escape closes ${width}`);check(await open.evaluate(el=>el===document.activeElement),`dialog returns focus ${width}`);
  check(await page.locator('video,input[type=email],form').count()===0,`no video signup billing or lead forms ${width}`);
  await context.close();
 }
 const page=await browser.newPage();const d1={'header':'.d-header','hero':'.d-hero','benefits':'.d-principles','workflow':'#ablauf','features':'#funktionen','categories':'.d-industry-section','faq':'#faq','closing':'.d-final','footer':'.d-footer'};
 for(const width of [1440,390]){await page.setViewportSize({width,height:width===1440?1000:844});await page.goto('http://127.0.0.1:3188/design/landing-d');await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:`${out}/d1-full-${width}.png`,fullPage:true});for(const [section,selector]of Object.entries(d1))await page.locator(selector).screenshot({path:`${out}/d1-${section}-${width}.png`});}
 await page.goto(base+'/');check(await page.locator('h1').innerText().then(t=>t.includes('Dein Unternehmen kennt sich aus')),'Green B retained on root');check((await page.request.get(base+'/api/health')).status()===403,'preview rejects API');
 check(errors.length===0,'no JavaScript errors');check(external.length===0,'no external browser requests');check(api.length===0,'no application API requests');
 await fs.writeFile(`${out}/RESULTS.json`,JSON.stringify({status:'PASS',checks,errors,external,api,widths:[1440,1024,768,390,375],productProviderCalls:0,designImages:'11 original assets generated separately with built-in image tool; no application provider activation'},null,2));console.log('LANDING_D2_PASS',checks.length);
}finally{await browser.close()}
