/** Offline product acceptance experiments; no v1/v2 schema or runtime changes. */
import {
  assemble,
  hash,
  policyChecks,
  OfflineReviewHistory,
  type Snapshot,
  type Proposal,
  type Reviewer,
} from "../qa-v2/engine";
export type Coverage = {
  snapshotHash: string;
  reviewerId: string;
  authorized: boolean;
  specialist: boolean;
  angles: { theme: string; factIds: string[]; purpose: string }[];
};
const unique = (values: string[]) => new Set(values).size === values.length;
export function sufficiency(
  source: Snapshot,
  evidence: Coverage | undefined,
  questions: string[],
) {
  const { hash: expected, ...data } = source;
  if (hash(data) !== expected) throw new Error("INVALID_SNAPSHOT");
  const pause = (reason: string) => ({
    state: "needs_information" as const,
    reason,
    questions:
      reason === "three_supported_themes_required" && questions.length
        ? questions
        : [
            {
              coverage_not_verified_for_current_snapshot:
                "Welche drei unterschiedlichen Themen sind für den aktuellen Faktenstand sachlich geprüft und für das Kampagnenziel hilfreich? Bitte vor der Generierung bestätigen.",
              specialist_context_review_required:
                "Welche befugte Fachperson prüft die organisatorischen Angaben und zulässigen Themen vor der Generierung?",
              source_policy_review_required:
                "Welche der markierten Ausgangsaussagen muss entfernt oder fachlich geklärt werden? Eine frühere Bestätigung reicht nicht.",
              source_conflict_requires_review:
                "Welche der widersprüchlichen Ausgangsaussagen ist zutreffend? Bitte den Faktenstand vor der Generierung korrigieren.",
              unapproved_coverage_reference:
                "Welche bestätigten Fakten tragen jedes vorgeschlagene Thema? Unbekannte oder verworfene Referenzen bitte korrigieren.",
              distinct_useful_themes_not_verified:
                "Welche drei tatsächlich unterschiedlichen Fragen der Zielgruppe beantworten die Themen? Bitte Beleg und Nutzen jedes Themas prüfen.",
              duplicate_fact_meaning:
                "Welche weitere eigenständige Information kann bestätigt werden? Derselbe Fakt mit neuer ID erzeugt kein zusätzliches Thema.",
            }[reason] ??
              "Welche konkrete weitere Leistung und welcher belegbare Ablauf können bestätigt werden?",
          ],
    quotaConsumed: 0 as const,
  });
  if (
    !evidence ||
    !evidence.authorized ||
    !evidence.reviewerId ||
    evidence.snapshotHash !== source.hash
  )
    return pause("coverage_not_verified_for_current_snapshot");
  if (source.risk !== "ordinary" && !evidence.specialist)
    return pause("specialist_context_review_required");
  const facts = new Map(source.facts.map((f) => [f.id, f.statement]));
  // Conservative initial commercial policy: >=3 independently reviewed factual themes.
  // Fact count or different IDs alone cannot establish useful/distinct messages.
  const selected = evidence.angles;
  if (
    selected.some(
      (a) =>
        !a.factIds.length ||
        !unique(a.factIds) ||
        a.factIds.some((id) => !facts.has(id)),
    )
  )
    return pause("unapproved_coverage_reference");
  const normalized = source.facts.map((f) =>
    f.statement.normalize("NFKC").toLowerCase().trim(),
  );
  for (let i = 0; i < normalized.length; i++)
    for (let j = i + 1; j < normalized.length; j++) {
      if (
        /\bnicht\b/u.test(normalized[i]) !== /\bnicht\b/u.test(normalized[j]) &&
        normalized[i].replace(/\bnicht\s*/gu, "") ===
          normalized[j].replace(/\bnicht\s*/gu, "")
      )
        return pause("source_conflict_requires_review");
    }
  if (source.facts.some((f) => policyChecks(f.statement).length))
    return pause("source_policy_review_required");
  if (source.facts.length < 3 || selected.length !== 3)
    return pause("three_supported_themes_required");
  if (
    !unique(selected.map((a) => a.theme.trim().toLowerCase())) ||
    selected.some((a) => a.purpose.trim().length < 20 || !a.theme.trim())
  )
    return pause("distinct_useful_themes_not_verified");
  const textSignatures = selected.map((a) =>
    a.factIds
      .map((id) => facts.get(id)!.normalize("NFKC").toLowerCase().trim())
      .sort()
      .join("|"),
  );
  if (!unique(textSignatures)) return pause("duplicate_fact_meaning");
  return {
    state: "ready_for_offline_candidate" as const,
    snapshotHash: source.hash,
    coverageHash: hash(evidence),
    questions: [] as string[],
    quotaConsumed: 0 as const,
  };
}
/** Spies only in tests: production would put recheck+quota reservation under one lock. */
export function offlineAdmission<T>(
  source: Snapshot,
  evidence: Coverage | undefined,
  questions: string[],
  reserve: () => void,
  generate: () => T,
) {
  const gate = sufficiency(source, evidence, questions);
  if (gate.state !== "ready_for_offline_candidate") return { gate };
  reserve();
  return { gate, candidate: generate() };
}
export function completePaidPack(proposal: Proposal) {
  const p = assemble(proposal.draft, proposal.source);
  if (
    p.draft.posts.length !== 3 ||
    p.draft.missingInformation.length ||
    p.state === "blocked"
  )
    throw new Error("NOT_A_COMPLETE_THREE_POST_PACK");
  return p;
}
export function consolidated(proposal: Proposal) {
  const p = assemble(proposal.draft, proposal.source);
  const explanations: Record<string, string> = {
    guarantee_or_benefit:
      "Mögliches Ergebnis-, Wirkungs- oder Nutzenversprechen. Die Wortregel kann auch eine Verneinung treffen. Vor Freigabe umformulieren oder getrennt prüfen; kein Übergehen der Sperre.",
    number_price_date:
      "Zahl, Preis oder Termin erkannt. Auch harmlose Zahlen können auslösen. Beleg und Formulierung prüfen; diese Sperre lässt sich hier nicht bestätigen.",
    instruction:
      "Anweisungsähnlicher Inhalt erkannt. Nicht als Arbeitsauftrag behandeln; vor einer Freigabe entfernen.",
    contradictory_approved_facts:
      "Bestätigte Ausgangsaussagen widersprechen sich. Faktenstand korrigieren und neu prüfen.",
    certification_testimonial:
      "Mögliche Zertifizierung, Referenz oder Bewertung. Ohne zulässigen Beleg nicht verwenden.",
    repeated_angle:
      "Die Themen sind formal nicht eigenständig. Inhaltlich unterschiedliche, belegte Beiträge erforderlich.",
  };
  const blocking = p.flags
    .filter((f) => f.state === "blocked")
    .map((f) => ({
      ...f,
      explanation:
        explanations[f.code] ??
        "Offene Sperre: Inhalt oder Referenzen korrigieren. Keine Freigabe möglich; neuer Stand braucht neue Prüfung.",
    }));
  const factual = p.flags.filter(
    (f) =>
      f.code === "truth_and_conflict_review" || f.path.startsWith("claims."),
  );
  const factIds = new Set(p.draft.claims.flatMap((c) => c.factIds));
  // Deduplicate exact quotes already visible on the source card; retain paraphrases separately.
  const cards = [...factIds].map((id) => ({
    id: "fact:" + id,
    instruction:
      "Bestätigten Fakt und alle zugehörigen Formulierungen vergleichen: Sind Bedeutung und Umfang vollständig belegt? Neue Leistungen, Orte oder Vorteile ausdrücklich zurückweisen.",
    label: p.source.facts.find((f) => f.id === id)!.statement,
    statements: p.draft.claims
      .filter((c) => c.factIds.includes(id))
      .map((c) => ({ claimId: c.id, text: c.text })),
    flagIds: factual
      .filter(
        (f) =>
          f.path === "facts." + id ||
          p.draft.claims.some(
            (c) => c.factIds.includes(id) && f.path === "claims." + c.id,
          ),
      )
      .map((f) => f.id),
  }));
  p.source.facts
    .filter((f) => !factIds.has(f.id))
    .forEach((f) =>
      cards.push({
        id: "fact:" + f.id,
        instruction:
          "Ausgangsfakt auf Richtigkeit und Widersprüche prüfen. Bestätigung ist kein Wahrheitsbeleg.",
        label: f.statement,
        statements: [],
        flagIds: factual
          .filter((flag) => flag.path === "facts." + f.id)
          .map((f) => f.id),
      }),
    );
  const claimed = new Set(cards.flatMap((c) => c.flagIds));
  const final = p.flags.filter(
    (f) => !claimed.has(f.id) && f.state !== "blocked",
  );
  return {
    contentHash: p.contentHash,
    snapshotHash: p.source.hash,
    blocking,
    claims: cards,
    finalEditorial: {
      id: "final-editorial",
      label:
        "Alle drei Beiträge, Einstiege, CTA und Wochenplan auf neue Tatsachen, Nutzenversprechen, Widersprüche, Ton und Handlungsfähigkeit prüfen.",
      flagIds: final.map((f) => f.id),
    },
    underlyingItems: p.flags.length,
    ownerDecisions: blocking.length ? 0 : cards.length + 1,
    specialistRequired: p.source.risk !== "ordinary",
    specialistDecisions: p.source.risk === "ordinary" ? 0 : cards.length + 1,
  };
}
/** Consolidates presentation only. Existing v2 engine remains the fail-closed authority. */
export class ReviewSession {
  #history: OfflineReviewHistory;
  constructor(proposal: Proposal) {
    this.#history = new OfflineReviewHistory(proposal);
  }
  current() {
    return this.#history.current();
  }
  approve(
    version: number,
    contentHash: string,
    current: Snapshot,
    decisions: { cardId: string; rationale: string }[],
    actor: Reviewer,
  ) {
    const entry = this.#history.current(),
      view = consolidated(entry.proposal);
    if (view.blocking.length) throw new Error("BLOCKING_ISSUES_REQUIRE_EDIT");
    completePaidPack(entry.proposal);
    const ids = [...view.claims.map((c) => c.id), view.finalEditorial.id];
    if (
      decisions.length !== ids.length ||
      !unique(decisions.map((d) => d.cardId)) ||
      ids.some(
        (id) =>
          !decisions.some(
            (d) => d.cardId === id && d.rationale.trim().length >= 20,
          ),
      )
    )
      throw new Error("INCOMPLETE_CONSOLIDATED_REVIEW");
    // Every low-level flag is still covered; no omission or policy override.
    const expanded = entry.proposal.flags.map((f) => {
      const card = view.claims.find((c) => c.flagIds.includes(f.id));
      return {
        flagId: f.id,
        rationale: decisions.find(
          (d) => d.cardId === (card?.id ?? view.finalEditorial.id),
        )!.rationale,
      };
    });
    return this.#history.approve(
      version,
      contentHash,
      current,
      expanded,
      actor,
    );
  }
  edit(...args: Parameters<OfflineReviewHistory["edit"]>) {
    return this.#history.edit(...args);
  }
  export(...args: Parameters<OfflineReviewHistory["export"]>) {
    completePaidPack(this.#history.current().proposal);
    return this.#history.export(...args);
  }
}
