import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const dir = dirname(fileURLToPath(import.meta.url));
const input = join(dir, "german-copy-quality.json");

const dataset = JSON.parse(readFileSync(input, "utf8"));

const unsupportedPatterns = [
  /\bgarantiert\b/i,
  /\bkostenlos\b/i,
  /\bzertifiziert\b/i,
  /\bmarktführer\b/i,
  /\b24\/7\b/i,
];

const genericPatterns = [
  /ein klarer blick auf dein nächstes projekt/i,
  /du möchtest mehr über das angebot erfahren/i,
  /was brauchst du für deinen nächsten schritt/i,
];

function evaluate(item) {
  const text = [item.hook, item.caption, item.cta].join(" ");

  const flags = [];

  if (unsupportedPatterns.some(pattern => pattern.test(text))) {
    flags.push("CLAIM_REVIEW_REQUIRED");
  }

  if (genericPatterns.some(pattern => pattern.test(text))) {
    flags.push("GENERIC_COPY");
  }

  if (item.hook.trim().length > 90) {
    flags.push("LONG_HOOK");
  }

  if (item.caption.trim().length < 35) {
    flags.push("SHORT_CAPTION");
  }

  return {
    id: item.id,
    expected: item.expected,
    flags,
    needsHumanReview: true,
    hookCharacters: item.hook.length,
    captionCharacters: item.caption.length,
  };
}

if (!Array.isArray(dataset.cases) || dataset.cases.length === 0) {
  throw new Error("INVALID_EVALUATION_DATASET");
}

const results = dataset.cases.map(evaluate);

const report = {
  datasetVersion: dataset.version,
  evaluatedCases: results.length,
  results,
  disclaimer:
    "Heuristic screening only. Flags are not proof of factual accuracy, marketing quality, or commercial performance.",
};

const output = join(dir, "quality-report.json");
writeFileSync(output, JSON.stringify(report, null, 2) + "\n");

console.log("GERMAN_COPY_EVALUATION_COMPLETE");
console.log(`Cases: ${results.length}`);

for (const result of results) {
  console.log(
    `${result.id}: ${result.flags.length ? result.flags.join(", ") : "NO_HEURISTIC_FLAGS"}`
  );
}

console.log(`Report: ${output}`);
