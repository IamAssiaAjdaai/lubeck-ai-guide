// @vitest-environment node
import {afterAll,describe,expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {createHash,randomUUID} from 'node:crypto';
import {Pool} from 'pg';
import {ProjectStore} from '../src/store';
import {WorkspacePackService} from '../src/workspace-packs';
import {WorkspaceService} from '../src/workspace';
import type {Pack} from '../src/pack.contract';
const url=process.env.MARKETING_TEST_DATABASE_URL;
const pool=url?new Pool({connectionString:url}):null;
afterAll(async()=>{await pool?.end();});
async function fixture(){
 const actor={id:randomUUID()},store=new ProjectStore(pool!);
 await pool!.query('INSERT INTO "user"(id,name,email,"emailVerified") VALUES($1,$2,$3,true)',[actor.id,'Synthetic policy QA',`${actor.id}@example.test`]);
 const project=await store.create(actor,'Fiktiver Büroservice');
 await store.revise(actor,project.id,0,{rawText:'Fictional local policy test.',identity:{name:project.name},facts:[{id:'service',statement:'Wir bieten Büroreinigung an.'},{id:'process',statement:'Eine Anfrage beginnt mit einem Erstgespräch.'},{id:'prepare',statement:'Bitte Unterlagen zum Termin mitbringen.'}]});
 await store.confirm(actor,project.id,1,['service','process','prepare']);
 const packs=new WorkspacePackService(pool!,true),workspace=new WorkspaceService(pool!,null);
 const command={expectedRevision:2,goal:'mehr_anfragen',audience:'Büroleitungen',channels:['linkedin'],language:'de-DE',idempotencyKey:randomUUID()};
 await workspace.draft(actor,project.id,{...{goal:command.goal,audience:command.audience,channel:'linkedin'},themesReviewed:true,expectedRevision:2});
 const job=await packs.generate(actor,project.id,command),content=job.versions[0].content as Pack;
 const edit=async(text:string)=>packs.edit(actor,project.id,job.id,{expectedVersion:(await packs.read(actor,project.id,job.id)).output_revision,posts:content.posts.map((p,i)=>i===0?p.text+' '+text:p.text),hooks:content.hooks,cta:content.cta});
 return{actor,project,packs,workspace,job,content,edit};
}
describe.skipIf(!url)('approval and export preserve the existing claim policy after edits',()=>{
 it('allows unsafe draft persistence for correction, but refuses price/guarantee approval',async()=>{
  const f=await fixture();await f.edit('Wir garantieren 100% mehr Kundschaft für 9,99 €.');
  expect((await f.packs.read(f.actor,f.project.id,f.job.id)).output_revision).toBe(2);
  await expect(f.workspace.review(f.actor,f.project.id,f.job.id,{expectedVersion:2,postIndex:0,image:null,acknowledged:true})).rejects.toMatchObject({code:'POST_CLAIM_REVIEW_REQUIRED'});
  expect((await f.workspace.reviews(f.actor,f.project.id,f.job.id,2)).every(r=>!r.textApproved&&!r.approved)).toBe(true);
 });
 it('does not grandfather previously approved unsafe copy into export',async()=>{
  const f=await fixture(),job=await f.edit('Wir garantieren 100% Erfolg.');const content=job.versions.find((v:{version:number})=>v.version===2).content;
  for(let i=0;i<3;i++)await pool!.query('INSERT INTO mkt_workspace_reviews(generation_id,version,post_index,binding_hash,image,actor_id) VALUES($1,2,$2,$3,null,$4)',[job.id,i,createHash('sha256').update(JSON.stringify({content,revision:2,postIndex:i,image:null})).digest('hex'),f.actor.id]);
  expect((await f.workspace.reviews(f.actor,f.project.id,job.id,2)).every(r=>!r.approved&&!r.textApproved)).toBe(true);
  for(const scope of ['texts','campaign'] as const)await expect(f.workspace.export(f.actor,f.project.id,job.id,{expectedVersion:2,scope})).rejects.toMatchObject({code:'POST_CLAIM_REVIEW_REQUIRED'});
 });
 it('supports correction, exact current-version review and manual export without weakening stale-version checks',async()=>{
  const f=await fixture();await f.edit('Wir garantieren Erfolg.');const corrected=await f.edit('Redaktionell präzisiert.');expect(corrected.output_revision).toBe(3);
  for(let i=0;i<3;i++)await f.workspace.review(f.actor,f.project.id,f.job.id,{expectedVersion:3,postIndex:i,image:null,acknowledged:true});
  expect((await f.workspace.export(f.actor,f.project.id,f.job.id,{expectedVersion:3,scope:'texts'})).files).toHaveLength(4);
  await expect(f.workspace.export(f.actor,f.project.id,f.job.id,{expectedVersion:2,scope:'texts'})).rejects.toMatchObject({code:'STALE_VERSION'});
 });
 it('does not let an unrelated tenant probe or approve copy',async()=>{
  const f=await fixture();await expect(f.workspace.review({id:randomUUID()},f.project.id,f.job.id,{expectedVersion:1,postIndex:0,image:null,acknowledged:true})).rejects.toMatchObject({code:'PROJECT_NOT_FOUND'});
 });
 it.each(['hooks','cta'] as const)('also checks edited %s instead of only post bodies',async(field)=>{
  const f=await fixture();await f.packs.edit(f.actor,f.project.id,f.job.id,{expectedVersion:1,posts:f.content.posts.map(p=>p.text),hooks:field==='hooks'?['Wir garantieren Erfolg.',...f.content.hooks.slice(1)]:f.content.hooks,cta:field==='cta'?'Für 9,99 € garantieren wir Erfolg.':f.content.cta});
  await expect(f.workspace.review(f.actor,f.project.id,f.job.id,{expectedVersion:2,postIndex:0,image:null,acknowledged:true})).rejects.toMatchObject({code:'POST_CLAIM_REVIEW_REQUIRED'});
  await expect(f.workspace.export(f.actor,f.project.id,f.job.id,{expectedVersion:2,scope:'texts'})).rejects.toMatchObject({code:'POST_CLAIM_REVIEW_REQUIRED'});
 });
});
