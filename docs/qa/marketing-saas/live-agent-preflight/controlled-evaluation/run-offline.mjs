// From repository root: node --conditions=react-server --import tsx docs/qa/marketing-saas/live-agent-preflight/controlled-evaluation/run-offline.mjs
import "../../../../../scripts/marketing-creative-offline-guard.mjs";
import { readFile, writeFile } from "node:fs/promises";
import { assemblePack, packSelectionSchema, copywritingV2Schema } from "../../../../../apps/marketing-saas-api/src/pack.contract.ts";
import { createPackProvider, maxOutputTokens } from "../../../../../apps/marketing-saas-api/src/pack.provider.ts";
import { assessThemes } from "../../../../../apps/marketing-saas-api/src/sufficiency.ts";
import { packMessages } from "../../../../../apps/marketing-saas-api/src/pack.prompt.ts";
import { copywritingMessages } from "../../../../../apps/marketing-saas-api/src/copywriting-v2.prompt.ts";
import { zodTextFormat } from "openai/helpers/zod";

const provider = createPackProvider(true, {});
const cases = JSON.parse(await readFile(new URL("./cases.json", import.meta.url), "utf8"));
const results = [];
const model = "gpt-5.6-terra"; // Sizing only. No OpenAI client is constructed.
for (const { id, objective, ...input } of cases) {
  const readiness = assessThemes(input.facts);
  if (!readiness.ready) throw new Error(id + ": insufficient facts");
  const themeIds = readiness.themes.map(theme => theme.factIds[0]);
  const selectedInput = {
    ...input,
    facts: [...themeIds.map(id => input.facts.find(fact => fact.id === id)), ...input.facts.filter(fact => !themeIds.includes(fact.id))],
  };
  const { selection } = await provider.generate(selectedInput);
  const result = assemblePack(selection, input, true);
  const posts = result.posts.map((post, index) => ({ ...post, hook: result.hooks[index] }));
  if (new Set(posts.map(post => post.factIds[0])).size !== 3 ||
      posts.some(post => post.channel !== input.channels[0])) {
    throw new Error(id + ": invalid baseline");
  }
  const requests = [
    { model, input: packMessages(selectedInput), text: { format: zodTextFormat(packSelectionSchema, "marketing_pack_v1") }, max_output_tokens: maxOutputTokens, store: false },
    { model, input: copywritingMessages(input, themeIds), text: { format: zodTextFormat(copywritingV2Schema, "marketing_copywriting_v2") }, max_output_tokens: 1800, store: false },
  ];
  const requestBytes = requests.map(request => Buffer.byteLength(JSON.stringify(request)));
  const appInputEstimate = requests.reduce((sum, request) => sum + Buffer.byteLength(JSON.stringify(request.input)) + 1024, 0);
  results.push({
    id, objective, input, themeIds, posts, days: result.days,
    distinctHooks: new Set(posts.map(post => post.hook)).size,
    fullRequestBodyBytes: requestBytes,
    reservationEurAtProposedRates: (appInputEstimate * 3 + (maxOutputTokens + 1800) * 18) / 1e6,
  });
}
await writeFile(new URL("./offline-controls.json", import.meta.url), JSON.stringify({ mode: "offline-template-controls", results }, null, 2) + "\n");
console.log("Offline controls:", results.map(({ id, posts, distinctHooks, fullRequestBodyBytes, reservationEurAtProposedRates }) => ({ id, posts: posts.length, distinctHooks, fullRequestBodyBytes, reservationEurAtProposedRates })));
