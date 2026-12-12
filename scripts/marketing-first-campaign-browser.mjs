import { chromium } from "playwright";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { performance } from "node:perf_hooks";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import assert from "node:assert/strict";

const origin = process.env.MARKETING_ORIGIN;
const mail = process.env.MARKETING_MAIL_DIRECTORY;
const evidence = process.env.MARKETING_BROWSER_EVIDENCE_ROOT;
if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(origin) || !mail || !evidence) throw Error("Local QA environment required");
await mkdir(evidence, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
const results = [];
const cases = [
  { name: "Nordstich", website: "https://nordstich.example", audience: "Menschen mit einer Jacke zur Änderung", channel: "instagram", subject: /Jacken/i },
  { name: "Fensterklar", website: "https://127.0.0.1", audience: "Hausverwaltungen in Bremen", channel: "linkedin", subject: /Fenster/i, manual: [
    "Wir bieten Fensterreinigung für Hausverwaltungen an.",
    "Eine Anfrage beginnt bei uns per E-Mail.",
    "Bitte halte für die Anfrage die Zahl der Fenster bereit.",
  ] },
  { name: "Radpunkt", website: "https://radpunkt.example", audience: "Menschen mit einem defekten Fahrrad", channel: "instagram", sparse: true },
];

async function run(sample) {
  const context = await browser.newContext({ viewport: { width: sample.manual ? 390 : 1440, height: 960 } });
  await context.route("**/*", route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const email = randomUUID() + "@example.test";
  const password = "Synthetic!" + randomUUID();
  const button = (name) => page.getByRole("button", { name, exact: true });
  try {
    await page.goto(origin + "/auth");
    await button("Neues Konto erstellen").click();
    const start = performance.now();
    await page.getByLabel("Dein Name").fill(sample.name);
    await page.getByLabel("E-Mail-Adresse").fill(email);
    await page.getByLabel("Passwort", { exact: true }).fill(password);
    await button("Konto erstellen").click();
    await page.getByRole("status").filter({ hasText: "Bitte bestätige" }).waitFor();
    const messages = await Promise.all((await readdir(mail)).map(async file =>
      JSON.parse(await readFile(join(mail, file), "utf8"))));
    const verification = messages.find(message => message.to === email && message.kind === "verify");
    assert(verification);
    await page.goto(verification.url);
    await page.goto(origin + "/auth");
    await page.getByLabel("E-Mail-Adresse").fill(email);
    await page.getByLabel("Passwort", { exact: true }).fill(password);
    await button("Anmelden").click();
    await button("Unternehmen anlegen").click();
    await page.getByLabel("Unternehmensname", { exact: true }).fill(sample.name);
    await page.getByLabel("Öffentliche Website (optional)", { exact: true }).fill(sample.website);
    await button("Unternehmen anlegen").click();
    if (sample.manual) {
      await page.getByRole("alert").filter({ hasText: "Die Website konnte nicht gelesen werden" }).waitFor();
      await page.getByLabel("Fakten zum Prüfen").fill(sample.manual.join("\n"));
      await button("Angaben speichern").click();
    } else {
      await page.getByText("Quellen-Vorschlag · ungeprüft", { exact: true }).first().waitFor();
      assert(await page.getByRole("link", { name: /Quelle ansehen/ }).count() > 0);
    }
    await page.locator(".pilot-fact input").first().waitFor();
    for (const fact of await page.locator(".pilot-fact input").all()) await fact.check();
    await page.getByRole("checkbox", { name: /Ich habe die ausgewählten/ }).check();
    await button("Ausgewählte Fakten bestätigen").click();
    await button("Weiter zur Kampagne →").click();
    await page.getByLabel("Wen möchtest du erreichen?").fill(sample.audience);
    await page.getByLabel("Wo möchtest du posten?").selectOption(sample.channel);
    await button("Weiter →").click();
    if (sample.sparse) {
      await page.getByRole("heading", { name: "Fast bereit!" }).waitFor();
      assert.equal(await button("Demo-Inhalte vorbereiten →").count(), 0);
      results.push({ case: sample.name, status: "blocked", secondsToBlock: (performance.now() - start) / 1000 });
      await page.screenshot({ path: join(evidence, sample.name + ".png") });
      return;
    }
    await page.getByRole("checkbox", { name: /Ich bestätige mein Marketingziel/ }).check();
    await button("Strategie bestätigen").click();
    await button("Demo-Inhalte vorbereiten →").click();
    await page.getByRole("heading", { name: "Deine Inhalte sind vorbereitet." }).waitFor();
    const preview = performance.now();
    const text = [];
    for (let post = 1; post <= 3; post++) {
      await page.getByRole("tab", { name: new RegExp("^Post " + post) }).click();
      text.push(await page.getByLabel("Beitrag " + post, { exact: true }).inputValue());
    }
    assert.equal(new Set(text).size, 3);
    const company = (await (await context.request.get(origin + "/api/projects")).json())[0];
    const saved = await (await context.request.get(`${origin}/api/projects/${company.id}`)).json();
    assert.equal(saved.context.facts.filter(fact => fact.confirmation).length, 3);
    assert.equal(saved.context.identity.website ?? null, sample.manual ? null : new URL(sample.website).href);
    assert.equal(await page.locator(".post-evidence h3").count(), 1);
    assert(text[0].match(sample.subject));
    assert(text.every(post => !post.match(/https?:|@|garantiert|kostenlos|\d+\s*€/i)));
    await page.getByRole("tab", { name: /^Post 1/ }).click();
    await button("Text bearbeiten").click();
    assert(await page.getByLabel("Beitrag 1", { exact: true }).evaluate(el => el === document.activeElement));
    await button("Später prüfen").click();
    assert.equal(await page.getByRole("tab", { name: /^Post 2/ }).getAttribute("aria-selected"), "true");
    assert(await button("Texte herunterladen").isDisabled());
    await page.screenshot({ path: join(evidence, sample.name + ".png") });
    for (let post = 1; post <= 3; post++) {
      await page.getByRole("tab", { name: new RegExp("^Post " + post) }).click();
      await page.getByRole("checkbox", { name: /Ich habe diesen gespeicherten Beitrag/ }).check();
      await button("Beitrag prüfen & freigeben").click();
      await page.getByText(`Post ${post} wurde für diesen gespeicherten Stand freigegeben.`, { exact: true }).waitFor();
    }
    const exportEvent = page.waitForEvent("download");
    await button("Texte herunterladen").click();
    const file = await exportEvent;
    await file.saveAs(join(evidence, sample.name + ".zip"));
    results.push({ case: sample.name, status: "preview-and-export", previewSeconds: (preview - start) / 1000,
      approvalAndExportSeconds: (performance.now() - preview) / 1000, text });
  } finally { await context.close(); }
}

try {
  for (const sample of cases) await run(sample);
} finally {
  await writeFile(join(evidence, "results.json"), JSON.stringify(results, null, 2) + "\n");
  await browser.close();
}
