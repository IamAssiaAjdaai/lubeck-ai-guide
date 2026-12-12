// From the repo root: node --conditions=react-server --import tsx apps/marketing-saas-api/evals/run-wf-copy.mjs <output directory>
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createPackProvider } from "../src/pack.provider.ts";
import { assemblePack } from "../src/pack.contract.ts";
import { assessThemes } from "../src/sufficiency.ts";
import "../../../scripts/marketing-creative-offline-guard.mjs";

const output = process.argv[2];
if (!output) throw new Error("An output directory is required.");

const cases = JSON.parse(await readFile(new URL("./wf-copy-cases.json", import.meta.url)));
const provider = createPackProvider(true, {});
await mkdir(output, { recursive: true });
for (const { id, ...input } of cases) {
  const admission = assessThemes(input.facts);
  let before = null;
  let after = null;
  if (admission.ready) {
    const { selection } = await provider.generate(input);
    before = assemblePack(selection, input);
    after = assemblePack(selection, input, true);
  }
  await writeFile(join(output, id + ".json"), JSON.stringify({
    mode: "synthetic-offline-draft-comparison",
    input, admission, before, after,
  }, null, 2) + "\n");
  const posts = pack => pack.posts.map((post, i) =>
    `### Beitrag ${i + 1} · ${post.channel}\n\n${post.text}`).join("\n\n");
  const markdown = [
    `# ${id} · ${input.businessName}`,
    "Synthetische Offline-Auswertung · Ungeprüfte Entwürfe",
    "## Bestätigte Angaben des Testfalls",
    ...input.facts.map(fact => `- ${fact.id}: ${fact.statement}`),
    ...(after ? [
      "## Bisherige Offline-Vorlage",
      posts(before),
      "## Überarbeitete Offline-Vorlage",
      posts(after),
      "## Überarbeiteter Aktionsplan",
      ...after.days.map(day => `- Tag ${day.day}: ${day.task}`),
    ] : ["## Erstellung gesperrt", ...admission.questions.map(question => `- ${question}`)]),
  ].join("\n\n") + "\n";
  await writeFile(join(output, id + ".md"), markdown);
}
