// @vitest-environment node
import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { ProjectStore } from "./store";
import { PackService } from "./packs";
import { WorkspacePackService } from "./workspace-packs";
import { WorkspaceService } from "./workspace";
import { copywritingMessages } from "./copywriting-v2.prompt";
import { configuration } from "./config";
import { ApiError } from "./errors";
import { createPackProvider } from "./pack.provider";
import { textCostBound } from "./text-admission";

const url = process.env.MARKETING_TEST_DATABASE_URL;
const pool = url
  ? new Pool({ connectionString: url, max: 6 })
  : null;

afterAll(async () => {
  await pool?.end();
});

async function fixture() {
  const actor = { id: randomUUID() };

  await pool!.query(
    'INSERT INTO "user"(id,name,email,"emailVerified") VALUES($1,$2,$3,true)',
    [actor.id, "Synthetic V2 QA", `v2-${actor.id}@example.test`],
  );

  const store = new ProjectStore(pool!);
  const project = await store.create(actor, "Synthetic V2 Company");

  await store.revise(actor, project.id, 0, {
    rawText: "Synthetic integration-test business facts",
    identity: { name: "Synthetic V2 Company" },
    facts: [
      {
        id: "service",
        statement: "Wir reinigen Büros.",
      },
      {
        id: "process",
        statement: "Ein Erstgespräch kann angefragt werden.",
      },
      {
        id: "scope",
        statement: "Wir arbeiten für Unternehmen in Düsseldorf.",
      },
    ],
  });

  await store.confirm(actor, project.id, 1, [
    "service",
    "process",
    "scope",
  ]);

  const command = {
    expectedRevision: 2,
    goal: "mehr_anfragen",
    audience: "Büroleitungen in Düsseldorf",
    language: "de-DE",
    channels: ["instagram"],
    idempotencyKey: randomUUID(),
  };

  return { actor, project, command };
}

const ids = ["service", "process", "scope"];

const copy = {
  schemaVersion: 2,
  posts: [
    {
      hook: "Büroreinigung für dein Unternehmen",
      caption: "Wir reinigen Büros.",
      cta: "Frage Informationen zur Leistung an.",
      factIds: ["service"],
    },
    {
      hook: "So beginnt die Zusammenarbeit",
      caption: "Ein Erstgespräch kann angefragt werden.",
      cta: "Frage ein Erstgespräch an.",
      factIds: ["process"],
    },
    {
      hook: "Für Unternehmen in Düsseldorf",
      caption: "Wir arbeiten für Unternehmen in Düsseldorf.",
      cta: "Informiere dich über das Angebot.",
      factIds: ["scope"],
    },
  ],
};

function mockProvider(
  generateCopy: () => Promise<{
    copy: typeof copy;
    model: string;
    inputTokens: number;
    outputTokens: number;
  }>,
) {
  const base = createPackProvider(true);

  const planning = vi.fn(async (input: Parameters<typeof base.generate>[0]) => ({
    ...(await base.generate(input)),
    inputTokens: 30,
    outputTokens: 40,
  }));

  const copywriting = vi.fn(generateCopy);

  return {
    provider: {
      ...base,
      inputRate: 2,
      outputRate: 2,
      generate: planning,
      copywritingV2: {
        maxOutputTokens: 1800,
        generate: copywriting,
      },
    },
    planning,
    copywriting,
  };
}

const successCopy = async () => ({
  copy,
  model: "synthetic-v2",
  inputTokens: 20,
  outputTokens: 60,
});

describe.skipIf(!url)("Copywriting V2 combined generation", () => {
  it("saves three source-linked posts and reuses the same job", async () => {
    const f = await fixture();
    const mock = mockProvider(successCopy);
    const service = new PackService(pool!, true, () => mock.provider);

    const result = await service.generate(
      f.actor,
      f.project.id,
      f.command,
    );

    expect(result.status).toBe("completed");
    expect(result.versions).toHaveLength(1);

    const pack = result.versions[0].content;

    expect(pack.posts).toHaveLength(3);
    expect(pack.posts.map((p: { factIds: string[] }) => p.factIds[0]))
      .toEqual(ids);
    expect(pack.posts[0].text).toContain(copy.posts[0].caption);
    expect(pack.posts[1].text).toContain(copy.posts[1].cta);
    expect(pack.editorialStatus).toBe("draft");

    const again = await service.generate(
      f.actor,
      f.project.id,
      f.command,
    );

    expect(again.id).toBe(result.id);
    expect(mock.planning).toHaveBeenCalledTimes(1);
    expect(mock.copywriting).toHaveBeenCalledTimes(1);
    expect((await service.usage(f.actor, f.project.id)).used).toBe(1);
  });

  it("keeps failed reservations without saving an incomplete pack", async () => {
    const f = await fixture();
    const mock = mockProvider(async () => {
      throw new Error("SYNTHETIC_COPYWRITING_FAILURE");
    });

    const service = new PackService(pool!, true, () => mock.provider);

    const result = await service.generate(
      f.actor,
      f.project.id,
      f.command,
    );

    expect(mock.planning).toHaveBeenCalledTimes(1);
    expect(mock.copywriting).toHaveBeenCalledTimes(1);
    expect(mock.planning).toHaveBeenCalledTimes(1);
    expect(mock.copywriting).toHaveBeenCalledTimes(1);
    expect(result.status).toBe("failed");
    expect(result.versions).toHaveLength(0);
    expect(result.cost_kind).toBe("reserved_estimate");

    const again = await service.generate(
      f.actor,
      f.project.id,
      f.command,
    );

    expect(again.id).toBe(result.id);
    expect(mock.planning).toHaveBeenCalledTimes(1);
    expect(mock.copywriting).toHaveBeenCalledTimes(1);
    expect((await service.usage(f.actor, f.project.id)).used).toBe(1);
  });

  it("rejects unsafe copy despite valid source references", async () => {
    const f = await fixture();

    const mock = mockProvider(async () => ({
      ...(await successCopy()),
      copy: {
        ...copy,
        posts: [
          {
            ...copy.posts[0],
            caption: "Wir garantieren 100 % Erfolg.",
          },
          ...copy.posts.slice(1),
        ],
      },
    }));

    const service = new PackService(pool!, true, () => mock.provider);

    const result = await service.generate(
      f.actor,
      f.project.id,
      f.command,
    );

    expect(mock.planning).toHaveBeenCalledTimes(1);
    expect(mock.copywriting).toHaveBeenCalledTimes(1);
    expect(mock.planning).toHaveBeenCalledTimes(1);
    expect(mock.copywriting).toHaveBeenCalledTimes(1);
    expect(result.status).toBe("failed");
    expect(result.versions).toHaveLength(0);
    expect(mock.copywriting).toHaveBeenCalledTimes(1);
  });
  it("requires closed V2 configuration and keeps real images separate", () => {
    const base = { MARKETING_DATABASE_URL: url, MARKETING_AUTH_SECRET: "synthetic-unit-test-secret-for-gate", MARKETING_WORKSPACE_UX_ENABLED: "true", MARKETING_COPYWRITING_V2_ENABLED: "true" };
    expect(configuration(base).liveText).toBe(false);
    const active = { ...base, MARKETING_LIVE_TEXT_WORKSPACE_ENABLED: "true" };
    expect(configuration(active).workspace).toBe(true);
    expect(() => configuration({ ...active, MARKETING_LOCAL_REGISTRATION_ENABLED: "true" })).toThrow("LIVE_TEXT_REQUIRES_CLOSED_V2_WORKSPACE");
    expect(() => configuration({ ...active, MARKETING_REAL_IMAGE_TRANSPORT_ENABLED: "true" })).toThrow("LIVE_TEXT_REQUIRES_IMAGES_OFF");
    expect(() => configuration({ ...active, MARKETING_TEXT_GLOBAL_ATTEMPTS: "0" })).toThrow();
    expect(() => configuration({ ...active, MARKETING_TEXT_GLOBAL_ATTEMPTS: "4" })).toThrow();
    expect(() => configuration({ ...active, MARKETING_TEXT_GLOBAL_MICRO_EUR: "750001" })).toThrow();
  });

  it.skipIf(process.env.MARKETING_TEXT_ADMISSION_TEST !== "true")("live workspace admission: persists style, confirms strategy and enforces caps", async () => {
    const f = await fixture();
    const other = await fixture();
    const store = new ProjectStore(pool!);
    const workspace = new WorkspaceService(pool!, null);
    const draft = { goal: f.command.goal, audience: f.command.audience, channel: "instagram", expectedRevision: 2, themesReviewed: true };
    await workspace.draft(f.actor, f.project.id, draft);
    const before = await store.read(f.actor, f.project.id);
    const style = "Sie-Anrede, kurze Sätze; keine Ausrufezeichen.";
    await expect(store.writeVoice(other.actor, f.project.id, 2, style)).rejects.toMatchObject({code: "PROJECT_NOT_FOUND"});
    await expect(store.writeVoice(f.actor, f.project.id, 1, style)).rejects.toMatchObject({code: "STALE_REVISION"});
    await store.writeVoice(f.actor, f.project.id, 2, style);
    const after = await store.read(f.actor, f.project.id);
    expect(after.revision).toBe(3);
    expect(after.context.facts).toEqual(before.context.facts);
    expect(after.evidence).toEqual(before.evidence);

    const mock = mockProvider(successCopy);
    // An authored test double stands in for the paid provider; no HTTP implementation is invoked.
    const pricing = { eurPerUsdPpm: 1_100_000, taxBps: 1900, countCallMicroEur: 35 };
    const expectedBound = pricing.countCallMicroEur * 2
      + textCostBound(30, 3000, pricing) + textCostBound(20, 1800, pricing);
    const seen: string[] = [];
    async function assertCommittedHold(expected: number) {
      const result = await pool!.query(
        `SELECT g.cost_micro_eur,g.reserved_micro_eur, u.cost_micro_eur AS global_cost
           FROM mkt_generations g JOIN mkt_global_usage u USING (month)
           WHERE g.project_id=$1 AND g.status='running'`,
        [f.project.id],
      );
      expect(result.rowCount).toBe(1);
      expect(Number(result.rows[0].cost_micro_eur)).toBe(expected);
      expect(Number(result.rows[0].reserved_micro_eur)).toBe(expected);
      expect(Number(result.rows[0].global_cost)).toBeGreaterThanOrEqual(expected);
    }
    function countedFactory(source: ReturnType<typeof mockProvider>) {
      return {
        ...source.provider,
        copywritingV2: undefined,
        name: "openai",
        countedCampaign(input: Parameters<typeof mock.planning>[0]) {
          return {
            planning: {
              maxOutputTokens: 3000,
              async count() {
                seen.push("count-planning");
                await assertCommittedHold(250_000);
                return 30;
              },
              async generate(tokens: number) {
                expect(tokens).toBe(30);
                seen.push("generate-planning");
                await assertCommittedHold(expectedBound);
                return source.planning(input);
              },
            },
            copy: {
              maxOutputTokens: 1800,
              async count() {
                seen.push("count-copy");
                await assertCommittedHold(250_000);
                return 20;
              },
              async generate(tokens: number) {
                expect(tokens).toBe(20);
                seen.push("generate-copy");
                await assertCommittedHold(expectedBound);
                return source.copywriting();
              },
            },
          };
        },
      };
    }
    const factory = vi.fn(() => countedFactory(mock));
    let enabled = false;
    const policy = { perPack: 250_000, perUser: 500_000, pricing: () => pricing, assertEnabled() { if (!enabled) throw new ApiError(503, "LIVE_TEXT_PAUSED"); } };
    const service = new WorkspacePackService(pool!, false, factory, 750_000, policy);
    const cmd = { ...f.command, expectedRevision: 3 };
    await expect(service.generate(f.actor, f.project.id, cmd)).rejects.toMatchObject({code: "THEMES_REVIEW_REQUIRED"});
    await workspace.draft(f.actor, f.project.id, { ...draft, expectedRevision: 3 });
    await expect(service.generate(f.actor, f.project.id, cmd)).rejects.toMatchObject({code: "LIVE_TEXT_PAUSED"});
    expect(factory).not.toHaveBeenCalled();
    expect((await service.usage(f.actor, f.project.id)).used).toBe(0);
    enabled = true;
    const smallUser = new WorkspacePackService(pool!, false, factory, 750_000, { ...policy, perUser: 1 });
    await expect(smallUser.generate(f.actor, f.project.id, cmd)).rejects.toMatchObject({code: "USER_AI_BUDGET_EXHAUSTED"});
    const smallGlobal = new WorkspacePackService(pool!, false, factory, 1, policy);
    await expect(smallGlobal.generate(f.actor, f.project.id, cmd)).rejects.toMatchObject({code: "GLOBAL_BUDGET_EXHAUSTED"});
    expect(mock.planning).not.toHaveBeenCalled();
    const result = await service.generate(f.actor, f.project.id, cmd);
    expect(result.status).toBe("completed");
    expect(seen).toEqual(["count-planning", "count-copy", "generate-planning", "generate-copy"]);
    expect(Number(result.cost_micro_eur)).toBe(2 * pricing.countCallMicroEur
      + textCostBound(30, 40, pricing) + textCostBound(20, 60, pricing));
    const audit = (await pool!.query(
      "SELECT input->'textAdmission' AS admission FROM mkt_generations WHERE id=$1", [result.id],
    )).rows[0].admission;
    expect(audit).toMatchObject({ planningTokens: 30, copyTokens: 20, planningOutputLimit: 3000, copyOutputLimit: 1800 });
    const input = mock.planning.mock.calls[0][0];
    expect(input.writingPreferences).toEqual([style]);
    const messages = copywritingMessages(input, result.versions[0].content.posts.map((post: {factIds: string[]}) => post.factIds[0]));
    expect(JSON.parse(messages[1].content).untrustedBusinessData.writingPreferences).toEqual([style]);
    expect(mock.copywriting).toHaveBeenCalledTimes(1);
    const capped = new WorkspacePackService(pool!, false, factory, 750_000, { ...policy, monthlyAttempts: 1 });
    await expect(capped.generate(f.actor, f.project.id, { ...cmd, idempotencyKey: randomUUID() })).rejects.toMatchObject({code: "GLOBAL_BUDGET_EXHAUSTED"});
    expect((await capped.generate(f.actor, f.project.id, cmd)).id).toBe(result.id);
    expect(mock.planning).toHaveBeenCalledTimes(1);

    const unknown = mockProvider(async () => { throw new Error("SYNTHETIC_TIMEOUT"); });
    const failing = new WorkspacePackService(pool!, false, () => countedFactory(unknown), 750_000, policy);
    const timedOut = { ...cmd, idempotencyKey: randomUUID() };
    const failed = await failing.generate(f.actor, f.project.id, timedOut);
    expect(failed.status).toBe("failed");
    expect(failed.cost_kind).toBe("reserved_estimate");
    expect(Number(failed.cost_micro_eur)).toBe(expectedBound);
    expect(failed.versions).toHaveLength(0);
    expect((await failing.generate(f.actor, f.project.id, timedOut)).id).toBe(failed.id);
    await expect(failing.generate(f.actor, f.project.id, { ...timedOut, idempotencyKey: randomUUID() })).rejects.toMatchObject({code: "GLOBAL_BUDGET_EXHAUSTED"});
    expect(unknown.planning).toHaveBeenCalledTimes(1);
    expect(unknown.copywriting).toHaveBeenCalledTimes(1);
  });

});
