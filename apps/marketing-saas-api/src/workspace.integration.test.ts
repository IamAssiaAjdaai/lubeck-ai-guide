// @vitest-environment node
import { afterAll, describe, it, expect, vi } from 'vitest';
vi.mock('server-only', () => ({}));
import { randomUUID } from 'node:crypto';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Pool } from 'pg';
import sharp from 'sharp';
import type { Pack } from './pack.contract';
import { ProjectStore } from './store';
import { WorkspacePackService } from './workspace-packs';
import { WorkspaceService } from './workspace';
import { CalendarService } from './calendar.server';
import { CreativeService } from './creative/service';
import { PrivateMedia } from './creative/storage';
import { createPackProvider } from './pack.provider';
const url = process.env.MARKETING_TEST_DATABASE_URL, pool = url ? new Pool({ connectionString: url, max: 12 }) : null, dirs: string[] = [];
afterAll(async () => {
    await pool?.end();
    for (const d of dirs)
        await rm(d, { recursive: true, force: true });
});
async function fixture(sparse = false) {
    const actor = { id: randomUUID() };
    await pool!.query('INSERT INTO "user"(id,name,email,"emailVerified") VALUES($1,\'Synthetic UX\',$2,true)', [actor.id, `ux-${actor.id}@example.test`]);
    const store = new ProjectStore(pool!), project = await store.create(actor, 'Fiktiver Reinigungsbetrieb');
    const statements = sparse ? ['Wir reinigen Büros.'] : ['Wir reinigen Büros.', 'Eine Anfrage beginnt per E-Mail.', 'Bitte Unterlagen zum Termin mitbringen.'];
    await store.revise(actor, project.id, 0, { rawText: 'Synthetic only', identity: { name: 'Fiktiver Reinigungsbetrieb' }, facts: statements.map((statement, i) => ({ id: 'f' + i, statement })) });
    await store.confirm(actor, project.id, 1, statements.map((_, i) => 'f' + i));
    const dir = await mkdtemp(join(tmpdir(), 'ux-review-'));
    dirs.push(dir);
    let now = Date.now();
    const media = new PrivateMedia(dir), creative = new CreativeService(pool!, media, () => new Date(now)), workspace = new WorkspaceService(pool!, creative), provider = createPackProvider(true), factory = vi.fn(() => provider), packs = new WorkspacePackService(pool!, true, factory);
    const command = { expectedRevision: 2, goal: 'mehr_anfragen', audience: 'Büroleitungen', language: 'de-DE', channels: ['instagram'], idempotencyKey: randomUUID() };
    await workspace.draft(actor, project.id, { goal: command.goal, audience: command.audience, channel: 'instagram', expectedRevision: 2, themesReviewed: !sparse });
    return { actor, store, project, creative, workspace, packs, command, factory, media, advance: () => { now += 25 * 3600000; } };
}
async function reviews(f: Awaited<ReturnType<typeof fixture>>, gid: string, image: {
    kind: 'job' | 'asset';
    id: string;
} | null = null) {
    for (let i = 0; i < 3; i++)
        await f.workspace.review(f.actor, f.project.id, gid, { expectedVersion: 1, postIndex: i, image: i === 0 ? image : null, acknowledged: true });
}
describe.skipIf(!url)('workspace persisted safety boundaries', () => {
    it('blocks sparse facts before provider initialization, attempts and global reservations', async () => { const f = await fixture(true); const before = (await pool!.query('SELECT * FROM mkt_global_usage')).rows; await expect(f.packs.generate(f.actor, f.project.id, f.command)).rejects.toMatchObject({ code: 'THREE_THEMES_REQUIRED' }); expect(f.factory).not.toHaveBeenCalled(); expect((await f.packs.usage(f.actor, f.project.id)).used).toBe(0); expect((await pool!.query('SELECT * FROM mkt_global_usage')).rows).toEqual(before); expect((await f.workspace.draft(f.actor, f.project.id)).audience).toBe('Büroleitungen'); });
    it('requires human theme confirmation bound to exact revision and command', async () => { const f = await fixture(); await f.workspace.draft(f.actor, f.project.id, { goal: 'mehr_anfragen', audience: 'Andere Zielgruppe', channel: 'instagram', expectedRevision: 2, themesReviewed: true }); await expect(f.packs.generate(f.actor, f.project.id, f.command)).rejects.toMatchObject({ code: 'THEMES_REVIEW_REQUIRED' }); expect(f.factory).not.toHaveBeenCalled(); });
    it('produces three distinct evidence topics; protects approvals, drafts and export cross-tenant', async () => {
        const f = await fixture(), other = await fixture(), j = await f.packs.generate(f.actor, f.project.id, f.command);
        expect(new Set(j.versions[0].content.posts.map((p: Pack["posts"][number]) => p.factIds[0])).size).toBe(3);
        await expect(f.workspace.export(f.actor, f.project.id, j.id, { expectedVersion: 1, scope: 'texts' })).rejects.toMatchObject({ code: 'POST_REVIEW_REQUIRED' });
        await reviews(f, j.id);
        await expect(f.workspace.review(other.actor, f.project.id, j.id, { expectedVersion: 1, postIndex: 0, image: null, acknowledged: true })).rejects.toMatchObject({ code: 'PROJECT_NOT_FOUND' });
        await expect(f.workspace.draft(other.actor, f.project.id)).rejects.toMatchObject({ code: 'PROJECT_NOT_FOUND' });
        await expect(f.workspace.export(other.actor, f.project.id, j.id, { expectedVersion: 1, scope: 'texts' })).rejects.toMatchObject({ code: 'PROJECT_NOT_FOUND' });
        const output = await f.workspace.export(f.actor, f.project.id, j.id, { expectedVersion: 1, scope: 'texts' });
        expect(output.files.filter(f => f.name.endsWith('beitrag.md'))).toHaveLength(3);
        expect(output.files.some(f => f.name.endsWith('.png'))).toBe(false);
        const text = output.files.map(x => Buffer.from(x.base64, 'base64').toString()).join(' ');
        for (const forbidden of [f.actor.id, 'snapshot', 'outputKey', 'api_key'])
            expect(text).not.toContain(forbidden);
    });
    it('invalidates review after saved edits and refuses historical export', async () => { const f = await fixture(), j = await f.packs.generate(f.actor, f.project.id, f.command); await reviews(f, j.id); const p = j.versions[0].content; await f.packs.edit(f.actor, f.project.id, j.id, { expectedVersion: 1, posts: p.posts.map((x: Pack["posts"][number]) => x.text + ' Neue Redaktion.'), hooks: p.hooks, cta: p.cta }); expect((await f.workspace.reviews(f.actor, f.project.id, j.id, 2)).every(r => !r.approved)).toBe(true); await expect(f.workspace.export(f.actor, f.project.id, j.id, { expectedVersion: 1, scope: 'texts' })).rejects.toMatchObject({ code: 'STALE_VERSION' }); });
    it('exports the exact edited copy and omits stale campaign excerpts', async () => {
        const f = await fixture();
        const job = await f.packs.generate(f.actor, f.project.id, f.command);
        const { id } = f.project;
        const pack: Pack = job.versions[0].content;
        await reviews(f, job.id);
        const text = 'Ein neuer Einstieg zur Büroreinigung.\n\nWir reinigen Büros.\n\nSchreiben Sie uns bei Fragen.';
        const posts = pack.posts.map((post, i) => i === 0 ? text : post.text);
        await f.packs.edit(f.actor, id, job.id, { expectedVersion: 1, posts, hooks: pack.hooks, cta: pack.cta });
        const states = await f.workspace.reviews(f.actor, id, job.id, 2);
        expect(states.map(r => r.approved)).toEqual([false, true, true]);
        await expect(f.workspace.export(f.actor, id, job.id, { expectedVersion: 2, scope: 'campaign' }))
            .rejects.toMatchObject({ code: 'POST_REVIEW_REQUIRED' });
        await f.workspace.review(f.actor, id, job.id, { expectedVersion: 2, postIndex: 0, image: null, acknowledged: true });
        const { files } = await f.workspace.export(f.actor, id, job.id, { expectedVersion: 2, scope: 'campaign' });
        const read = (name: string) => Buffer.from(files.find(file => file.name === name)!.base64, 'base64').toString();
        expect(read('post-1/beitrag.md')).toContain(text);
        const plan = read('marketing-aktivitaeten.md');
        expect(plan).toContain('Stand 2');
        expect(plan).toContain('### Post 1\n\nEinstieg: siehe freigegebenen Beitrag.\n\nHandlungsaufforderung: siehe freigegebenen Beitrag.');
        expect(plan).not.toContain(pack.hooks[0]);
        expect(plan).toContain(pack.hooks[1]);
        await f.packs.edit(f.actor, id, job.id, { expectedVersion: 2, posts, hooks: pack.hooks, cta: 'Fragen Sie Informationen an.' });
        expect((await f.workspace.reviews(f.actor, id, job.id, 3)).map(r => r.approved)).toEqual([false, false, false]);
    });
    it('exports clean approved bytes and links current plan entries to their post, then blocks a changed context', async () => {
        const f = await fixture();
        const job = await f.packs.generate(f.actor, f.project.id, f.command);
        const pack: Pack = job.versions[0].content;
        const { id } = f.project;
        await reviews(f, job.id);
        const { files } = await f.workspace.export(f.actor, id, job.id, { expectedVersion: 1, scope: 'texts' });
        const read = (name: string) => Buffer.from(files.find(file => file.name === name)!.base64, 'base64').toString();
        for (const [i, post] of pack.posts.entries()) {
            expect(read(`post-${i + 1}/beitrag.md`)).toBe(post.text);
        }
        const plan = read('marketing-aktivitaeten.md');
        expect(plan).toContain('Offline-Vorlage');
        expect(plan).toContain(`Handlungsaufforderung: ${pack.cta}`);
        expect(plan).toContain('Zugeordnete Unternehmensangaben');
        expect(read('post-1/beitrag.md')).not.toMatch(/Zugeordnete|Faktenreferenzen/);
        expect(plan).toContain('Tag 2: Prüfe Beitrag 2');
        expect(plan).toContain('Eine Anfrage beginnt per E-Mail.');
        await f.store.revise(f.actor, id, 2, {
            rawText: "Updated synthetic profile",
            identity: { name: "Fiktiver Reinigungsbetrieb" },
            facts: [{ id: "updated", statement: "Anfragen laufen über unser Kontaktformular." }],
        });
        expect((await f.workspace.reviews(f.actor, id, job.id, 1)).every(r => !r.approved && !r.textApproved)).toBe(true);
        expect((await f.packs.read(f.actor, id, job.id)).versions[0].content).toEqual(pack);
        await expect(f.workspace.export(f.actor, id, job.id, { expectedVersion: 1, scope: 'texts' }))
            .rejects.toMatchObject({ code: 'WORKSPACE_CONTEXT_STALE' });
    });
    it('keeps the saved version and text approvals unchanged across exports and calendar transitions', async () => {
        const f = await fixture();
        const job = await f.packs.generate(f.actor, f.project.id, f.command);
        const { id } = f.project;
        await reviews(f, job.id);
        const snapshot = async () => ({
            versions: (await pool!.query(
                'SELECT * FROM mkt_pack_versions WHERE generation_id=$1 ORDER BY version', [job.id],
            )).rows,
            approvals: (await pool!.query(
                'SELECT * FROM mkt_workspace_reviews WHERE generation_id=$1 ORDER BY version,post_index', [job.id],
            )).rows,
        });
        const before = await snapshot();
        const exportScope = (scope: 'texts' | 'campaign') =>
            f.workspace.export(f.actor, id, job.id, { expectedVersion: 1, scope });
        const baseline = await exportScope('texts');
        const calendar = new CalendarService(pool!, f.workspace);
        const tomorrow = new Date(Date.now() + 86400000).toISOString();
        const entry = await calendar.create(f.actor, id, { generationId: job.id, postIndex: 0, plannedAt: tomorrow });
        await calendar.change(f.actor, id, entry.id, { action: 'move', expectedRevision: 1, plannedAt: tomorrow });
        await calendar.change(f.actor, id, entry.id, { action: 'mark_published', expectedRevision: 2, acknowledged: true });
        expect(await exportScope('campaign')).toEqual(baseline);
        expect(await snapshot()).toEqual(before);

        await pool!.query(
            "UPDATE mkt_workspace_reviews SET binding_hash='invalid' WHERE generation_id=$1 AND version=1 AND post_index=0",
            [job.id],
        );
        for (const scope of ['texts', 'campaign'] as const) {
            await expect(exportScope(scope)).rejects.toMatchObject({ code: 'POST_REVIEW_REQUIRED' });
        }
        expect((await snapshot()).versions).toEqual(before.versions);
    });
    it('revalidates source bytes and approvals, while text-only export remains available', async () => { const f = await fixture(), j = await f.packs.generate(f.actor, f.project.id, f.command); const bytes = await sharp({ create: { width: 80, height: 80, channels: 4, background: '#162d2c' } }).png().toBuffer(); let a = await f.creative.upload(f.actor, f.project.id, bytes, 'image/png'); a = await f.creative.metadata(f.actor, f.project.id, a.id, { expectedRevision: a.revision, name: 'Eigene synthetische Quelle', alt: 'Geometrisches Testbild', role: 'business_photo' }); await f.creative.approveAsset(f.actor, f.project.id, a.id, { expectedRevision: a.revision, rightsConfirmed: true, sourceConfirmed: true }); await reviews(f, j.id, { kind: 'asset', id: a.id }); expect((await f.workspace.export(f.actor, f.project.id, j.id, { expectedVersion: 1, scope: 'campaign' })).files.some(x => x.name.endsWith('bild.png'))).toBe(true); await writeFile(join(f.media.directory, a.id), Buffer.from('tampered')); await expect(f.workspace.export(f.actor, f.project.id, j.id, { expectedVersion: 1, scope: 'campaign' })).rejects.toMatchObject({ code: 'ASSET_INTEGRITY_FAILED' }); await expect(f.workspace.export(f.actor, f.project.id, j.id, { expectedVersion: 1, scope: 'texts' })).resolves.toBeTruthy(); });
    it('keeps mock expiry scoped to campaign downloads and respects exact post binding', async () => { const f = await fixture(), j = await f.packs.generate(f.actor, f.project.id, f.command); const img = await f.creative.enqueue(f.actor, f.project.id, 'image', { generationId: j.id, expectedVersion: 1, postIndex: 0, objective: 'leistung_erklaeren', ratio: '1:1', idempotencyKey: randomUUID() }); await f.creative.processImage(f.actor, f.project.id, img.id); const output = await f.creative.output(f.actor, f.project.id, img.id); await f.creative.review(f.actor, f.project.id, img.id, { outputHash: output.metadata.outputHash, imageReviewed: true, textReviewed: true, syntheticAcknowledged: true }); await f.creative.attach(f.actor, f.project.id, img.id); await expect(f.workspace.review(f.actor, f.project.id, j.id, { expectedVersion: 1, postIndex: 1, image: { kind: 'job', id: img.id }, acknowledged: true })).rejects.toMatchObject({ code: 'CREATIVE_REVIEW_STALE' }); await reviews(f, j.id, { kind: 'job', id: img.id }); f.advance(); await expect(f.workspace.export(f.actor, f.project.id, j.id, { expectedVersion: 1, scope: 'campaign' })).rejects.toMatchObject({ code: 'CREATIVE_UNAVAILABLE' }); expect((await f.workspace.reviews(f.actor, f.project.id, j.id, 1))[0]).toMatchObject({ approved: false, textApproved: true }); await expect(f.workspace.export(f.actor, f.project.id, j.id, { expectedVersion: 1, scope: 'texts' })).resolves.toBeTruthy(); });

    it('reuses valid mock pixels after a text edit with fresh combined approval and no new attempt',async()=>{
      const f=await fixture(),j=await f.packs.generate(f.actor,f.project.id,f.command);
      const image=await f.creative.enqueue(f.actor,f.project.id,'image',{generationId:j.id,expectedVersion:1,postIndex:0,objective:'leistung_erklaeren',ratio:'1:1',idempotencyKey:randomUUID()});await f.creative.processImage(f.actor,f.project.id,image.id);
      const before=await f.creative.output(f.actor,f.project.id,image.id);const p=j.versions[0].content as Pack;
      const usage=(await f.creative.read(f.actor,f.project.id)).usage;
      await f.packs.edit(f.actor,f.project.id,j.id,{expectedVersion:1,posts:p.posts.map(post=>post.text+' Redaktion.'),hooks:p.hooks,cta:p.cta});
      await f.creative.rebindForWorkspace(f.actor,f.project.id,image.id,{expectedVersion:2});
      const after=await f.creative.output(f.actor,f.project.id,image.id);expect(after.bytes).toEqual(before.bytes);expect((await f.creative.read(f.actor,f.project.id)).usage).toEqual(usage);
      await expect(f.workspace.review(f.actor,f.project.id,j.id,{expectedVersion:2,postIndex:0,image:{kind:'job',id:image.id},acknowledged:true})).rejects.toMatchObject({code:'CREATIVE_REVIEW_REQUIRED'});
      await f.creative.review(f.actor,f.project.id,image.id,{outputHash:after.metadata.outputHash,imageReviewed:true,textReviewed:true,syntheticAcknowledged:true});await f.creative.attach(f.actor,f.project.id,image.id);
      await expect(f.workspace.review(f.actor,f.project.id,j.id,{expectedVersion:2,postIndex:0,image:{kind:'job',id:image.id},acknowledged:true})).resolves.toMatchObject({approved:true});
      const saved = await f.packs.read(f.actor, f.project.id, j.id);
      expect(saved.versions.find(v => v.version === 1)?.content).toEqual(p);
      expect(saved.versions.find(v => v.version === 2)?.content.posts.map((post: Pack["posts"][number]) => post.text))
        .toEqual(p.posts.map(post => post.text + ' Redaktion.'));
      f.advance();await expect(f.creative.rebindForWorkspace(f.actor,f.project.id,image.id,{expectedVersion:2})).rejects.toMatchObject({code:'CREATIVE_UNAVAILABLE'});
    });

    it("rejects approval and export when saved evidence is corrupted", async () => {
        const f = await fixture();
        const j = await f.packs.generate(
            f.actor, f.project.id, f.command
        );

        expect(j.status).toBe("completed");

        const original = j.versions[0].content;

        try {
            await pool!.query(
                `UPDATE mkt_pack_versions
                 SET content = jsonb_set(
                   content,
                   '{posts,0,factIds}',
                   '["missing-fact"]'::jsonb
                 )
                 WHERE generation_id=$1 AND version=1`,
                [j.id],
            );

            await expect(
                f.workspace.review(
                    f.actor, f.project.id, j.id,
                    {
                        expectedVersion: 1,
                        postIndex: 0,
                        image: null,
                        acknowledged: true,
                    }
                )
            ).rejects.toMatchObject({
                code: "POST_EVIDENCE_INVALID",
            });

            await expect(
                f.workspace.export(
                    f.actor, f.project.id, j.id,
                    { expectedVersion: 1, scope: "texts" }
                )
            ).rejects.toMatchObject({
                code: "POST_EVIDENCE_INVALID",
            });
        } finally {
            await pool!.query(
                `UPDATE mkt_pack_versions
                 SET content=$2::jsonb
                 WHERE generation_id=$1 AND version=1`,
                [j.id, JSON.stringify(original)],
            );
        }
    });

    it("invalidates existing approvals after evidence corruption", async () => {
        const f = await fixture();
        const j = await f.packs.generate(
            f.actor, f.project.id, f.command
        );

        expect(j.status).toBe("completed");
        await reviews(f, j.id);

        const original = j.versions[0].content;

        try {
            await pool!.query(
                `UPDATE mkt_pack_versions
                 SET content = jsonb_set(
                   content,
                   '{posts,1,factIds}',
                   '[]'::jsonb
                 )
                 WHERE generation_id=$1 AND version=1`,
                [j.id],
            );

            const status = await f.workspace.reviews(
                f.actor, f.project.id, j.id, 1
            );

            expect(status.every(r => !r.approved)).toBe(true);
            expect(status.every(r => !r.textApproved)).toBe(true);

            await expect(
                f.workspace.export(
                    f.actor, f.project.id, j.id,
                    { expectedVersion: 1, scope: "texts" }
                )
            ).rejects.toMatchObject({
                code: "POST_EVIDENCE_INVALID",
            });
        } finally {
            await pool!.query(
                `UPDATE mkt_pack_versions
                 SET content=$2::jsonb
                 WHERE generation_id=$1 AND version=1`,
                [j.id, JSON.stringify(original)],
            );
        }
    });


    it("calendar plans drafts but requires approval before manual publication", async () => {
      const f = await fixture();
      const j = await f.packs.generate(f.actor, f.project.id, f.command);
      expect(j.status).toBe("completed");

      const calendar = new CalendarService(pool!, f.workspace);
      const plannedAt = new Date(Date.now() + 86400000).toISOString();
      const window = new URL("http://127.0.0.1/calendar");
      window.searchParams.set(
        "from", new Date(Date.now() - 3600000).toISOString()
      );
      window.searchParams.set(
        "to", new Date(Date.now() + 7 * 86400000).toISOString()
      );

      const created = await calendar.create(
        f.actor, f.project.id,
        { generationId: j.id, postIndex: 0, plannedAt }
      );
      expect(created.created).toBe(true);

      let listed = await calendar.list(f.actor, f.project.id, window);
      let entry = listed.entries.find(e => e.id === created.id);
      expect(entry?.status).toBe("review");

      await expect(calendar.change(
        f.actor, f.project.id, created.id,
        {
          action: "mark_published",
          expectedRevision: entry!.revision,
          acknowledged: true
        }
      )).rejects.toMatchObject({ code: "CALENDAR_REVIEW_REQUIRED" });

      await f.workspace.review(
        f.actor, f.project.id, j.id,
        {
          expectedVersion: 1,
          postIndex: 0,
          image: null,
          acknowledged: true
        }
      );

      listed = await calendar.list(f.actor, f.project.id, window);
      entry = listed.entries.find(e => e.id === created.id);
      expect(entry?.status).toBe("ready");

      await calendar.change(
        f.actor, f.project.id, created.id,
        {
          action: "mark_published",
          expectedRevision: entry!.revision,
          acknowledged: true
        }
      );

      listed = await calendar.list(f.actor, f.project.id, window);
      entry = listed.entries.find(e => e.id === created.id);
      expect(entry?.status).toBe("published");
      expect(entry?.manualPublishedAt).toBeTruthy();
    });

    it("calendar rejects manual publication after a saved text edit", async () => {
      const f = await fixture();
      const j = await f.packs.generate(f.actor, f.project.id, f.command);
      const calendar = new CalendarService(pool!, f.workspace);

      await f.workspace.review(
        f.actor, f.project.id, j.id,
        {
          expectedVersion: 1,
          postIndex: 0,
          image: null,
          acknowledged: true
        }
      );

      const created = await calendar.create(
        f.actor, f.project.id,
        {
          generationId: j.id,
          postIndex: 0,
          plannedAt: new Date(Date.now() + 86400000).toISOString()
        }
      );

      const pack = j.versions[0].content;
      await f.packs.edit(
        f.actor, f.project.id, j.id,
        {
          expectedVersion: 1,
          posts: pack.posts.map(p => p.text + " Neue Redaktion."),
          hooks: pack.hooks,
          cta: pack.cta
        }
      );

      const window = new URL("http://127.0.0.1/calendar");
      window.searchParams.set(
        "from", new Date(Date.now() - 3600000).toISOString()
      );
      window.searchParams.set(
        "to", new Date(Date.now() + 7 * 86400000).toISOString()
      );

      const listed = await calendar.list(f.actor, f.project.id, window);
      const entry = listed.entries.find(e => e.id === created.id);

      expect(entry?.status).toBe("review");
      expect(entry?.staleVersion).toBe(true);

      await expect(calendar.change(
        f.actor, f.project.id, created.id,
        {
          action: "mark_published",
          expectedRevision: entry!.revision,
          acknowledged: true
        }
      )).rejects.toMatchObject({ code: "CALENDAR_REVIEW_REQUIRED" });
    });

});
