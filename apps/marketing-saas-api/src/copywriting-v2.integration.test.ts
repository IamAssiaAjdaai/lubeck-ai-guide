// @vitest-environment node
import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { ProjectStore } from "./store";
import { PackService } from "./packs";
import { createPackProvider } from "./pack.provider";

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
});
