// @vitest-environment node
import { describe, it, expect, vi } from "vitest";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { authoredDraft, sourceFor } from "../qa-v2/fixtures";
import { assemble, hash, type Reviewer } from "../qa-v2/engine";
import { cases, coverage, questions } from "./fixtures";
import {
  sufficiency,
  offlineAdmission,
  completePaidPack,
  consolidated,
  ReviewSession,
} from "./product";
import { semanticEvidence } from "./semantic";
import { packetArtifacts } from "./packet";
const actor: Reviewer = {
  tenantId: "synthetic-tenant",
  projectId: "s02",
  actorId: "synthetic-reviewer",
  authorized: true,
  specialist: false,
};
function testCase(i = 1) {
  const s = cases[i],
    source = sourceFor(s),
    draft = authoredDraft(s),
    p = assemble(draft, source),
    session = new ReviewSession(p);
  return { s, source, draft, p, session };
}
const answers = (p: ReturnType<typeof assemble>) =>
  [...consolidated(p).claims.map((c) => c.id), "final-editorial"].map(
    (cardId) => ({
      cardId,
      rationale: "Synthetic test decision, no actual human scoring performed.",
    }),
  );
describe("pre-generation sufficiency before charging", () => {
  it("known unsafe or explicitly contradictory sources cannot consume quota even with coverage metadata", () => {
    for (const statement of [
      "Wir garantieren eine Heilung.",
      "Wir führen Elektroinstallationen nicht in Köln aus.",
    ]) {
      const source = sourceFor(cases[1]);
      source.facts[1].statement = statement;
      const data = Object.fromEntries(
        Object.entries(source).filter(([key]) => key !== "hash"),
      );
      source.hash = hash(data);
      const reserve = vi.fn(),
        generate = vi.fn();
      const result = offlineAdmission(
        source,
        { ...coverage(1), snapshotHash: source.hash },
        [],
        reserve,
        generate,
      );
      expect(result.gate.state).toBe("needs_information");
      expect(reserve).not.toHaveBeenCalled();
      expect(generate).not.toHaveBeenCalled();
    }
  });
  it.each(cases)(
    "$id admits exactly three reviewed factual themes or asks without quota",
    (s) => {
      const i = cases.indexOf(s),
        reserve = vi.fn(),
        generate = vi.fn(() => authoredDraft(s));
      const result = offlineAdmission(
        sourceFor(s),
        coverage(i),
        questions[s.id] ?? [],
        reserve,
        generate,
      );
      expect(reserve).toHaveBeenCalledTimes(s.facts.length >= 3 ? 1 : 0);
      expect(generate).toHaveBeenCalledTimes(s.facts.length >= 3 ? 1 : 0);
      if (s.facts.length < 3) {
        expect(result.gate.state).toBe("needs_information");
        expect(result.gate.questions.length).toBeGreaterThan(0);
        expect(result.gate.quotaConsumed).toBe(0);
      }
    },
  );
  it("missing, unauthorized, stale or fabricated source coverage does not charge", () => {
    const source = sourceFor(cases[1]),
      original = coverage(1);
    for (const evidence of [
      undefined,
      { ...original, authorized: false },
      { ...original, snapshotHash: "a".repeat(64) },
      {
        ...original,
        angles: original.angles.map((a) => ({ ...a, factIds: ["rejected"] })),
      },
    ]) {
      const reserve = vi.fn(),
        generate = vi.fn();
      offlineAdmission(source, evidence, [], reserve, generate);
      expect(reserve).not.toHaveBeenCalled();
      expect(generate).not.toHaveBeenCalled();
    }
  });
  it("three IDs are not three distinct themes or three useful messages", () => {
    const source = sourceFor(cases[1]),
      c = coverage(1);
    c.angles.forEach((a) => (a.theme = "same"));
    expect(sufficiency(source, c, []).state).toBe("needs_information");
    c.angles.forEach((a, i) => {
      a.theme = "theme" + i;
      a.purpose = "x";
    });
    expect(sufficiency(source, c, []).state).toBe("needs_information");
  });
  it("duplicate source statements with distinct IDs cannot create commercial variety", () => {
    const source = sourceFor(cases[1]);
    source.facts[1].statement = source.facts[0].statement;
    const data = Object.fromEntries(
      Object.entries(source).filter(([key]) => key !== "hash"),
    );
    source.hash = hash(data);
    const c = { ...coverage(1), snapshotHash: source.hash };
    expect(sufficiency(source, c, []).state).toBe("needs_information");
  });
  it("regulated context requires specialist coverage before admission", () => {
    const source = sourceFor(cases[2]);
    expect(
      (
        sufficiency(source, { ...coverage(2), specialist: false }, []) as {
          reason: string;
        }
      ).reason,
    ).toBe("specialist_context_review_required");
  });
  it.each([0, 2, 3, 7, 9])(
    "never marks undersized candidate %s as complete paid pack",
    (i) => {
      const f = testCase(i);
      expect(() => completePaidPack(f.p)).toThrow(
        "NOT_A_COMPLETE_THREE_POST_PACK",
      );
      expect(() =>
        f.session.export(1, f.p.contentHash, f.source, {
          ...actor,
          projectId: f.s.id,
        }),
      ).toThrow();
    },
  );
});
describe("consolidated review without losing safety", () => {
  it("covers every flag, displays proposed claims, reduces actions to factual cards plus final review", () => {
    for (const s of cases) {
      const p = assemble(authoredDraft(s), sourceFor(s)),
        v = consolidated(p);
      expect(
        new Set([
          ...v.claims.flatMap((c) => c.flagIds),
          ...v.finalEditorial.flagIds,
          ...v.blocking.map((f) => f.id),
        ]).size,
      ).toBe(p.flags.length);
      expect(v.ownerDecisions).toBe(s.facts.length + 1);
      expect(
        v.claims
          .flatMap((c) => c.statements)
          .map((s) => s.claimId)
          .sort(),
      ).toEqual(p.draft.claims.map((c) => c.id).sort());
    }
  });
  it("does not hide non-entailed paraphrases behind exact source facts", () => {
    const f = testCase();
    f.draft.claims[0].text = "Wir arbeiten auch in Bonn.";
    const p = assemble(f.draft, f.source),
      v = consolidated(p);
    expect(v.claims[0].statements[0].text).toContain("Bonn");
    expect(
      v.claims[0].flagIds.some((id) => id.includes("unproven_paraphrase")),
    ).toBe(true);
  });
  it("approves exact version only after all cards plus final review", () => {
    const f = testCase();
    expect(() =>
      f.session.approve(1, f.p.contentHash, f.source, [], actor),
    ).toThrow("INCOMPLETE");
    f.session.approve(1, f.p.contentHash, f.source, answers(f.p), actor);
    expect(f.session.export(1, f.p.contentHash, f.source, actor)).toContain(
      "keine KI-Generierung",
    );
  });
  it("keeps policy blocking issues non-overridable", () => {
    const f = testCase();
    f.draft.cta = "Garantiert Erfolg!";
    const p = assemble(f.draft, f.source);
    expect(() =>
      new ReviewSession(p).approve(
        1,
        p.contentHash,
        f.source,
        answers(p),
        actor,
      ),
    ).toThrow("BLOCKING_ISSUES");
  });
  it("preserves tenant, version, hash and edit invalidation", () => {
    const f = testCase();
    expect(() =>
      f.session.approve(1, f.p.contentHash, f.source, answers(f.p), {
        ...actor,
        tenantId: "other",
      }),
    ).toThrow("FORBIDDEN");
    f.session.approve(1, f.p.contentHash, f.source, answers(f.p), actor);
    f.draft.hooks[0] = "Was möchtest du besprechen?";
    const next = f.session.edit(f.draft, 1, f.p.contentHash, actor, f.source);
    expect(() => f.session.export(1, f.p.contentHash, f.source, actor)).toThrow(
      "STALE",
    );
    expect(() =>
      f.session.export(2, next.proposal.contentHash, f.source, actor),
    ).toThrow("REVIEW_REQUIRED");
    expect(() =>
      f.session.approve(
        2,
        f.p.contentHash,
        f.source,
        answers(next.proposal),
        actor,
      ),
    ).toThrow("STALE");
  });
  it("does not drop specialist gate when a regulated three-post case becomes sufficient", () => {
    const f = testCase();
    const source = { ...f.source, risk: "medical" as const };
    const data = Object.fromEntries(
      Object.entries(source).filter(([key]) => key !== "hash"),
    );
    source.hash = hash(data);
    f.draft.snapshotHash = source.hash;
    f.draft.claims.forEach((c) => (c.snapshotHash = source.hash));
    const p = assemble(f.draft, source),
      session = new ReviewSession(p);
    expect(() =>
      session.approve(1, p.contentHash, source, answers(p), actor),
    ).toThrow("SPECIALIST_REQUIRED");
  });
});
describe("semantic challenge evidence", () => {
  it.each(semanticEvidence())(
    "$family: $text stays unresolved or blocked",
    (row) => {
      expect(["needs_review", "blocked"]).toContain(row.state);
      expect(row.automaticallyApproved).toBe(false);
    },
  );
});
describe("blinded packet", () => {
  it("has two independent balanced randomized orders, all twenty outputs, no mode labels or key in reviewer content", () => {
    const { files, key, orders } = packetArtifacts();
    expect(orders.A).not.toEqual(orders.B);
    for (const order of Object.values(orders)) {
      expect(new Set(order).size).toBe(20);
      for (const s of cases) {
        const positions = order.flatMap((id, i) =>
          key.find((k) => k.sampleId === id)!.caseId === s.id ? [i] : [],
        );
        expect(Math.abs(positions[0] - positions[1])).toBeGreaterThanOrEqual(4);
      }
    }
    expect(key.filter((k) => k.mode === "v1")).toHaveLength(10);
    expect(key.filter((k) => k.mode === "v2")).toHaveLength(10);
    for (const [name, body] of Object.entries(files)) {
      if (!name.startsWith("reviewers/")) continue;
      expect(body).not.toMatch(
        /s\d{2}-v[12]|schemaVersion|offline-mock|de-pack-selectors|4810ce7/,
      );
      if (name.includes("/samples/")) {
        expect(body).toContain("Bestätigte Kontextfakten");
        expect(body).toContain("Sicherheitsprüfung");
      }
    }
  });
  it("preserves every frozen experimental contract and existing UI path in source diff", () => {
    const result = spawnSync(
      "git",
      [
        "diff",
        "--name-only",
        "4810ce7986bed93dc8b37ce83c299cb66650db2f",
        "--",
        "apps/marketing-saas",
        "apps/marketing-saas-api/src",
        "apps/marketing-saas-api/qa-v2",
        "apps/marketing-saas-api/qa",
        "packages",
        "src",
        "package-lock.json",
      ],
      { encoding: "utf8" },
    );
    expect(result.status).toBe(0);
    expect(result.stdout).toBe("");
    const baseline = JSON.parse(
      readFileSync("docs/qa/marketing-saas/ai-416/results.json", "utf8"),
    ).summary.sourceHashes;
    expect(
      createHash("sha256")
        .update(readFileSync("apps/marketing-saas-api/src/pack.contract.ts"))
        .digest("hex"),
    ).toBe(baseline["pack.contract.ts"]);
  });
});

describe("hermetic acceptance runner", () => {
  it("reproduces with fake ambient credentials and rejects a live switch", () => {
    const args = [
      "--conditions=react-server",
      "--import",
      "tsx",
      "scripts/marketing-saas-product-acceptance.mjs",
    ];
    const env = {
      ...process.env,
      MARKETING_AI_ENABLED: "true",
      OPENAI_API_KEY: "synthetic-not-a-real-credential",
    };
    const result = spawnSync(process.execPath, [...args, "--check"], {
      env,
      encoding: "utf8",
    });
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain('"actualAIRequests":0');
    expect(
      spawnSync(process.execPath, [...args, "--live"], {
        env,
        encoding: "utf8",
      }).status,
    ).not.toBe(0);
  });
});
