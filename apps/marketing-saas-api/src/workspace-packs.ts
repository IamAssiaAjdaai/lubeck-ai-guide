import { copyRisk, workspaceDigest } from "./workspace";
import { createHash } from "node:crypto";
import { hasValidPostEvidence } from "./post-evidence";
import type { Pool, PoolClient } from "pg";
import { getApprovedBrandFacts, brandContextSchema } from "@marketing/core";
import { PackService, type LiveTextPolicy } from "./packs";
import { packSelectionSchema, campaignCommandSchema, type Pack } from "./pack.contract";
import { createPackProvider, type PackProvider } from "./pack.provider";
import { ProjectStore, transaction, type Principal } from "./store";
import { assessThemes } from "./sufficiency";
import { ApiError } from "./errors";
/** Local additive admission. Frozen v1 and experimental v2 remain unchanged.
 * V1's own locked expectedRevision recheck closes the source TOCTOU gap before
 * quota admission: a context mutation after preflight is rejected as stale. */
export class WorkspacePackService extends PackService {
    constructor(private readonly db: Pool, demo = true, factory: () => PackProvider = () => createPackProvider(demo),
        globalBudget?: number, livePolicy?: LiveTextPolicy) {
        super(db, demo, () => {
            if (!demo && !livePolicy)
                throw new ApiError(503, "WORKSPACE_OFFLINE_ONLY");
            const p = factory();
            if (!demo && !p.copywritingV2 && !p.countedCampaign)
                throw new ApiError(503, "WORKSPACE_OFFLINE_ONLY");

            function orderedInput(input: Parameters<PackProvider["generate"]>[0]) {
                const gate = assessThemes(input.facts);
                if (!gate.ready) throw new Error("WORKSPACE_SOURCE_CHANGED");
                const ids = gate.themes.map(theme => theme.factIds[0]);
                return { ...input, facts: [
                    ...ids.map(id => input.facts.find(fact => fact.id === id)!),
                    ...input.facts.filter(fact => !ids.includes(fact.id)),
                ] };
            }
            function selectionFor(result: Awaited<ReturnType<PackProvider["generate"]>>, ids: readonly string[]) {
                const selection = packSelectionSchema.parse(result.selection);
                const topics = selection.posts.map(post => post.factIds.length === 1 ? post.factIds[0] : "");
                if (topics.some(topic => !ids.includes(topic)) || new Set(topics).size !== 3)
                    throw new Error("WORKSPACE_THEME_OUTPUT_MISMATCH");
                if (p.copywritingV2 || p.countedCampaign)
                    selection.posts = ids.map(id => selection.posts.find(post => post.factIds[0] === id)!);
                return { ...result, selection };
            }
            return {
                ...p,
                async generate(input) {
                    const ordered = orderedInput(input);
                    return selectionFor(await p.generate(ordered), ordered.facts.slice(0, 3).map(fact => fact.id));
                },
                countedCampaign: p.countedCampaign && ((input, ids) => {
                    const campaign = p.countedCampaign!(orderedInput(input), ids);
                    return {
                        ...campaign,
                        planning: {
                            ...campaign.planning,
                            async generate(tokens) {
                                return selectionFor(await campaign.planning.generate(tokens), ids);
                            },
                        },
                    };
                }),
            };
        }, globalBudget, livePolicy);
    }
    protected override async carryTextReviews(
        client: PoolClient, generationId: string, revision: number, contextRevision: number,
        version: number, previous: Pack, current: Pack,
    ) {
        if (revision !== contextRevision || previous.cta !== current.cta ||
            copyRisk(previous) || !hasValidPostEvidence(previous)) return;
        const saved = (await client.query<{ content: Pack }>(
            "SELECT content FROM mkt_pack_versions WHERE generation_id=$1 AND version=$2",
            [generationId, version + 1],
        )).rows[0].content;
        const reviews = (await client.query<{ post_index: number; binding_hash: string }>(
            "SELECT post_index,binding_hash FROM mkt_workspace_reviews WHERE generation_id=$1 AND version=$2 AND image IS NULL",
            [generationId, version],
        )).rows;
        for (const { post_index: postIndex, binding_hash: hash } of reviews) {
            if (previous.posts[postIndex].text !== current.posts[postIndex].text ||
                previous.hooks[postIndex] !== current.hooks[postIndex]) continue;
            if (hash !== workspaceDigest({ content: previous, revision, postIndex, image: null })) continue;
            // Keep the original reviewer and timestamp, while binding the unchanged text to the new snapshot.
            await client.query(
                `INSERT INTO mkt_workspace_reviews(generation_id,version,post_index,binding_hash,image,actor_id,created_at)
                 SELECT generation_id,$3,post_index,$4,NULL,actor_id,created_at
                 FROM mkt_workspace_reviews WHERE generation_id=$1 AND version=$2 AND post_index=$5 AND binding_hash=$6 AND image IS NULL`,
                [generationId, version, version + 1, workspaceDigest({ content: saved, revision, postIndex, image: null }), postIndex, hash],
            );
        }
    }
    override async list(actor: Principal, pid: string) { const rows = await super.list(actor, pid); const dates = (await this.db.query("SELECT g.id,input->'channels'->>0 AS channel,(SELECT max(v.created_at) FROM mkt_pack_versions v WHERE v.generation_id=g.id) AS updated_at FROM mkt_generations g WHERE g.project_id=$1", [pid])).rows; return rows.map(r => ({ ...r, ...dates.find(d => d.id === r.id) })); }
    override async generate(actor: Principal, pid: string, raw: unknown) {
        const command = campaignCommandSchema.parse(raw), store = new ProjectStore(this.db);
        await transaction(this.db, async (c) => {
            const project = await store.authorize(c, actor, pid, true, true);
            if (project.revision !== command.expectedRevision)
                throw new ApiError(409, "STALE_REVISION");
            const stored = (await c.query("SELECT context FROM mkt_brand_versions WHERE project_id=$1 AND revision=$2", [pid, project.revision])).rows[0];
            const facts = stored ? getApprovedBrandFacts(brandContextSchema.parse(stored.context)) : [];
            if (!facts.length)
                throw new ApiError(409, "CONFIRMED_FACTS_REQUIRED");
            const gate = assessThemes(facts.map(f => ({ id: f.id, statement: f.statement, sourceUrls: [] })));
            if (!gate.ready)
                throw new ApiError(422, "THREE_THEMES_REQUIRED");
            const d = (await c.query("SELECT data FROM mkt_workspace_drafts WHERE project_id=$1 AND user_id=$2 AND updated_at>now()-interval '30 days'", [pid, actor.id])).rows[0]?.data;
            const v1Goal = d?.goal === 'aktion_bewerben' ? 'sichtbarkeit' : d?.goal;
            const expectedFingerprint = createHash("sha256").update(JSON.stringify({
                goal: d?.goal,
                audience: d?.audience,
                channel: d?.channel,
                revision: project.revision,
                themes: gate.themes
            })).digest("hex");
            if (!d?.themesReviewed ||
                !d.strategyFingerprint ||
                d.strategyFingerprint !== expectedFingerprint ||
                d.expectedRevision !== project.revision ||
                v1Goal !== command.goal ||
                d.audience !== command.audience ||
                command.channels.length !== 1 ||
                d.channel !== command.channels[0])
                throw new ApiError(409, "THEMES_REVIEW_REQUIRED");
        });
        return super.generate(actor, pid, raw);
    }
}
