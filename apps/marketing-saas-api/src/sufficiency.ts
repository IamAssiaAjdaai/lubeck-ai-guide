import type { AllowedFact } from "./pack.contract";
// Conservative admission aid, not a semantic truth detector. Approval of the sources
// and an explicit human theme check are both necessary; IDs/count alone never admit.
export const themeRules = [
    { id: "service", title: "Deine Leistung", question: "Welche konkrete Leistung bietest du an?", pattern: /reinig|repar|änderungsarbeit|berat|gestalt|wartung|unterricht|schulung|schnitt|pflege|montage|bieten|service/iu },
    { id: "process", title: "So beginnt die Zusammenarbeit", question: "Wie können Interessierte bei dir anfragen?", pattern: /anfrage|kontakt|erstgespräch|erstgespraech|ablauf|besprech|terminvereinbarung/iu },
    { id: "preparation", title: "Gut vorbereitet", question: "Was solltest du vor einer Anfrage von Interessierten wissen?", pattern: /vorbereit|unterlagen|mitbringen|benötigen|benoetigen|bereithalten|\bbereit\b/iu },
    { id: "scope", title: "Für wen und wo", question: "Für welche Kundengruppe oder welches Einsatzgebiet gilt dein Angebot?", pattern: /zielgruppe|richten uns|einsatzgebiet|arbeiten für|arbeiten fuer|betreuen|regional|ausschließlich in|\bfür\s+(?:unternehmen|betriebe|firmen)\s+in\s+[\p{L}-]{3,50}\b/iu },
] as const;
const signature = (s: string) => s.normalize("NFKC").toLocaleLowerCase("de-DE").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
/** Shared conservative policy, not semantic claim verification. Human edits must
 * not bypass restrictions already applied to source facts before generation. */
export function assessClaimRisk(statements: readonly string[]) {
    if (statements.some(s => /medizin|arzt|ärzt|therap|gesundheit|steuerberat|rechtsberat|finanz|versicherung|anlageberat/iu.test(s))) return "specialist_required" as const;
    if (statements.some(s => /ignorier|system.?prompt|garantier|heilung|heilen|rendite|risikofrei|zertifiz|\b(?:iso|din)\b|\b\d+[.,]?\d*\s*(?:€|euro|%)/iu.test(s))) return "source_review_required" as const;
    return null;
}
export function assessThemes(facts: AllowedFact[]) {
    const normalized = [...new Map(facts.map(f => [signature(f.statement), f])).values()];
    const risk = assessClaimRisk(normalized.map(f=>f.statement));
    const blocked = risk === "source_review_required";
    const regulated = risk === "specialist_required";
    const priority = [themeRules[2], themeRules[1], themeRules[3], themeRules[0]];
    const category = (statement: string) => priority.find(r => r.pattern.test(statement))?.id;
    const used = new Set<string>();
    const themes = themeRules.flatMap(rule => {
        const f = normalized.find(f => !used.has(f.id) && category(f.statement) === rule.id);
        if (!f)
            return [];
        used.add(f.id);
        return [{ id: rule.id, title: rule.title, factIds: [f.id], statement: f.statement }];
    }).slice(0, 3);
    const questions = themeRules.filter(rule => !themes.some(t => t.id === rule.id)).map(r => r.question).slice(0, 2);
    return { ready: !blocked && !regulated && themes.length === 3, themes,
        reason: regulated ? "specialist_required" : blocked ? "source_review_required" : themes.length === 3 ? "ready" : "missing_themes",
        questions: regulated ? ["Für diesen Fachbereich ist eine gesonderte fachliche Prüfung nötig. Die Erstellung bleibt gesperrt."] : blocked ? ["Bitte mögliche Versprechen, sensible Aussagen oder Anweisungen in deinen Fakten klären und korrigieren."] : themes.length === 3 ? [] : questions,
        limitation: "Konservative Wortregeln und deine Quellenprüfung ersetzen keine semantische oder fachliche Prüfung.",
    };
}
export type Sufficiency = ReturnType<typeof assessThemes>;
