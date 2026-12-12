import { chromium } from "playwright";
import { readFile, writeFile, mkdir, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { createRequire } from "node:module";
import { createHash, randomUUID } from "node:crypto";
import sharp from "sharp";
const require = createRequire(import.meta.url);
const origin = "http://127.0.0.1:3168";
const logoName = `Synthetisches QA-Logo ${Date.now()}`;
const root = "docs/qa/marketing-saas/creative-04";
await mkdir(root + "/screenshots", { recursive: true });
await mkdir(root + "/exports", { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({
  storageState: "/private/tmp/marketing-creative-04-auth.json",
  viewport: { width: 1440, height: 1000 },
  acceptDownloads: true,
});
const external = [],
  errors = [],
  checks = [];
await context.route("**/*", (route) => {
  if (new URL(route.request().url()).origin === origin) return route.continue();
  external.push(route.request().url());
  return route.abort();
});
context.setDefaultTimeout(20000);
const page = await context.newPage();
page.on("pageerror", (e) => errors.push(e.message));
const assert = (value, message) => {
  if (!value) throw new Error(message);
  checks.push(message);
  console.log(`PASS ${message}`);
};
async function json(path, body) {
  const r = await context.request.fetch(origin + path, {
    method: body === undefined ? "GET" : "POST",
    headers: body === undefined ? {} : { origin },
    ...(body === undefined ? {} : { data: body }),
  });
  if (!r.ok()) throw new Error(`HTTP ${r.status()} ${path}: ${await r.text()}`);
  return r.json();
}
try {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(origin + "/auth");
  await page
    .getByRole("button", { name: "Marketing-Packs", exact: true })
    .click();
  await page
    .getByRole("button", { name: /· Demo · Entwurf/ })
    .first()
    .click();
  const studio = page.locator(".creative-studio");
  await studio
    .getByRole("heading", { name: "Dein Text. Ein passender Bildentwurf." })
    .waitFor();
  await studio
    .locator("summary")
    .filter({ hasText: "Private Mediathek" })
    .click();
  const logo = await sharp(
    Buffer.from(
      '<svg width="160" height="160" xmlns="http://www.w3.org/2000/svg"><rect width="160" height="160" rx="32" fill="#162D2C"/><circle cx="80" cy="80" r="40" fill="#D0EB8D"/><rect x="70" y="30" width="20" height="100" fill="#C8BCEE"/></svg>',
    ),
  )
    .png()
    .toBuffer();
  const assetCount = await studio.locator(".creative-asset").count();
  await studio.getByLabel("QA-Bild hochladen").setInputFiles({
    name: "synthetisches-qa-logo.png",
    mimeType: "image/png",
    buffer: logo,
  });
  await studio.getByText(/Privat gespeichert/).waitFor();
  await page.waitForFunction(
    (n) => document.querySelectorAll(".creative-asset").length === n + 1,
    assetCount,
  );
  const card = studio.locator(".creative-asset").last();
  await card.getByLabel("Bildname").fill(logoName);
  await card
    .getByLabel("Bildbeschreibung")
    .fill(
      "Geometrisches Testzeichen in Forest, Lime und Lilac; keine finale Marke.",
    );
  await card.getByLabel("Verwendung").selectOption("logo");
  await card.getByRole("button", { name: "Bildangaben speichern" }).click();
  await card.getByText(/eigene QA-Datei · v2/).waitFor();
  await card.getByRole("checkbox").check();
  await card.getByRole("button", { name: "Quelle freigeben" }).click();
  await card.getByText(/Freigegebene Quelle/).waitFor();
  checks.push(
    "UI upload → metadata → independent rights/source acknowledgement → approval",
  );
  const photoName = `Synthetische QA-Referenz ${Date.now()} · kein realer Betrieb`;
  const countBeforePhoto = await studio.locator(".creative-asset").count();
  await studio.getByLabel("QA-Bild hochladen").setInputFiles({
    name: "synthetic-reference.png",
    mimeType: "image/png",
    buffer: logo,
  });
  await page.waitForFunction(
    (n) => document.querySelectorAll(".creative-asset").length === n + 1,
    countBeforePhoto,
  );
  const photoCard = studio.locator(".creative-asset").last();
  await photoCard.getByLabel("Bildname").fill(photoName);
  await photoCard
    .getByLabel("Bildbeschreibung")
    .fill(
      "Synthetisches geometrisches QA-Motiv, kein Foto realer Mitarbeiter oder Räume.",
    );
  await photoCard.getByLabel("Verwendung").selectOption("business_photo");
  await photoCard
    .getByRole("button", { name: "Bildangaben speichern" })
    .click();
  await photoCard.getByText(/eigene QA-Datei · v2/).waitFor();
  await photoCard.getByRole("checkbox").check();
  await photoCard.getByRole("button", { name: "Quelle freigeben" }).click();
  await photoCard.getByText(/Freigegebene Quelle/).waitFor();
  await studio.locator("summary").filter({ hasText: "Brand Kit" }).click();
  await studio
    .getByLabel("Freigegebenes Logo")
    .selectOption({ label: logoName });
  await studio.getByRole("checkbox", { name: photoName, exact: true }).check();
  await studio.getByRole("button", { name: "Brand Kit speichern" }).click();
  await studio.getByText(/Brand Kit gespeichert/).waitFor();
  for (const width of [1440, 768, 390, 375]) {
    await page.setViewportSize({ width, height: 1000 });
    await studio.screenshot({
      path: `${root}/screenshots/brand-kit-media-${width}.png`,
    });
    assert(
      !(await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      )),
      `no overflow brand-kit/media ${width}`,
    );
  }
  await studio.locator("summary").filter({ hasText: "Brand Kit" }).click();
  await studio
    .locator("summary")
    .filter({ hasText: "Private Mediathek" })
    .click();
  await studio
    .getByRole("combobox", { name: "Bildstil", exact: true })
    .selectOption("editorial");
  await studio
    .getByRole("combobox", { name: "Bildgrundlage", exact: true })
    .selectOption("edit");
  await studio
    .getByRole("group", { name: "Freigegebene Referenzen wählen · maximal 4" })
    .getByRole("checkbox", { name: photoName, exact: true })
    .check();
  assert(
    await studio
      .getByRole("button", { name: "Mock-Bild erstellen", exact: true })
      .isDisabled(),
    "image admission requires preview and human brief confirmation",
  );
  const previewProject = (await json("/api/projects"))[0];
  const beforePreview = (
    await json(`/api/projects/${previewProject.id}/creative`)
  ).usage;
  await studio
    .getByRole("button", { name: "Bildbrief prüfen", exact: true })
    .click();
  await studio
    .getByText("Bildbrief bereit. Noch kein Versuch oder Budget reserviert.")
    .waitFor();
  assert(
    JSON.stringify(
      (await json(`/api/projects/${previewProject.id}/creative`)).usage,
    ) === JSON.stringify(beforePreview),
    "preview consumes no attempt or cost reservation",
  );
  for (const width of [1440, 768, 390, 375]) {
    await page.setViewportSize({ width, height: 1000 });
    await studio
      .getByRole("region", { name: "Vorschau des Bildbriefs" })
      .scrollIntoViewIfNeeded();
    await page.screenshot({
      path: `${root}/screenshots/brief-preview-${width}.png`,
    });
    assert(
      !(await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      )),
      `brief preview no overflow ${width}`,
    );
  }
  await studio
    .getByRole("checkbox", {
      name: "Ich habe den Bildbrief und die freigegebenen Fakten geprüft.",
    })
    .check();
  await studio
    .getByRole("button", { name: "Mock-Bild erstellen", exact: true })
    .click();
  await studio.getByText(/Mock-Entwurf erstellt/).waitFor();
  await page.waitForFunction(() => {
    const img = document.querySelector(".creative-art img");
    return img?.complete && img.naturalWidth === 800;
  });
  assert(
    await studio
      .locator(".creative-art img")
      .evaluate((img) => img.complete && img.naturalWidth === 800),
    "actual private mock image rendered with deterministic branding",
  );
  await studio
    .getByRole("checkbox", { name: /Ich habe dieses Bild und diesen Text/ })
    .check();
  await studio
    .getByRole("button", { name: "Prüfen und am Post anhängen" })
    .click();
  await studio.getByRole("button", { name: "Am Post angehängt" }).waitFor();
  const downloads = [];
  page.on("download", (d) => downloads.push(d));
  await studio
    .getByRole("button", { name: "Demo-Bild + Nachweis exportieren" })
    .click();
  await studio
    .getByText(/Demo-Bild und Versionsnachweis heruntergeladen/)
    .waitFor();
  for (let n = 0; n < 30 && downloads.length < 2; n++)
    await page.waitForTimeout(100);
  assert(
    downloads.length === 2,
    "manual export produces demo PNG and bound review metadata",
  );
  for (const d of downloads)
    await d.saveAs(`${root}/exports/${d.suggestedFilename()}`);
  const files = downloads.map((d) => d.suggestedFilename()),
    meta = JSON.parse(
      await readFile(
        `${root}/exports/${files.find((n) => n.endsWith(".json"))}`,
        "utf8",
      ),
    );
  const png = await readFile(
    `${root}/exports/${files.find((n) => n.endsWith(".png"))}`,
  );
  assert(
    meta.demo &&
      meta.synthetic &&
      meta.notDocumentaryEvidence &&
      meta.provider === "mock",
    "export is honestly marked synthetic/demo/mock, never documentary evidence",
  );
  assert(
    createHash("sha256").update(png).digest("hex") === meta.outputHash,
    "exported pixel hash matches the exact reviewed output",
  );
  assert(
    meta.manifestVersion === 2 &&
      meta.disclosure === "MOCK – OHNE KI GENERIERT",
    "manifest v2 explicitly discloses mock origin",
  );
  assert(
    !JSON.stringify(meta).includes('"actor"') &&
      !meta.brief &&
      !meta.facts &&
      !meta.kit,
    "external export omits review actor and full business context",
  );
  const axe = [];
  for (const width of [1440, 768, 390, 375]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.evaluate(() => document.fonts.ready);
    await studio.screenshot({
      path: `${root}/screenshots/creative-workspace-${width}.png`,
    });
    if (width <= 768) {
      const jump = studio.getByRole("link", {
        name: "Direkt zu Bildprüfung & Export ↓",
      });
      await jump.click();
      const target = studio.locator(".creative-review");
      assert(
        await target.evaluate((el) => {
          const r = el.getBoundingClientRect();
          return r.top >= 0 && r.top < innerHeight;
        }),
        `review/export jump reaches controls ${width}`,
      );
      await page.screenshot({
        path: `${root}/screenshots/review-actions-${width}.png`,
      });
    }
    await studio.locator(".creative-result").scrollIntoViewIfNeeded();
    await page.screenshot({
      path: `${root}/screenshots/creative-result-${width}.png`,
    });
    assert(
      !(await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      )),
      `no overflow creative workspace ${width}`,
    );
    await page.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
    const result = await page.evaluate(() =>
      window.axe.run(document, {
        runOnly: {
          type: "tag",
          values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"],
        },
      }),
    );
    axe.push({
      width,
      violations: result.violations,
      incomplete: result.incomplete.map((v) => ({
        id: v.id,
        nodes: v.nodes.length,
      })),
    });
    assert(
      result.violations.length === 0,
      `axe WCAG A/AA has no automated violations ${width}`,
    );
  }
  const expiryPage = await context.newPage();
  await expiryPage.clock.install();
  await expiryPage.goto(page.url());
  await expiryPage
    .getByRole("button", { name: "Marketing-Packs", exact: true })
    .click();
  await expiryPage
    .getByRole("button", { name: /· Demo · Entwurf/ })
    .first()
    .click();
  const expiryStudio = expiryPage.locator(".creative-studio");
  await expiryStudio
    .getByRole("button", { name: "Am Post angehängt" })
    .waitFor();
  await expiryPage.clock.fastForward(25 * 60 * 60 * 1000);
  await expiryStudio.getByText(/Ausgabe abgelaufen/).waitFor();
  assert(
    (
      await expiryStudio
        .getByLabel("Bildverlauf")
        .locator("option:checked")
        .innerText()
    ).includes("Abgelaufen"),
    "cached history label reflects expiry rather than ready",
  );
  assert(
    await expiryStudio
      .getByRole("button", { name: "Demo-Bild + Nachweis exportieren" })
      .isDisabled(),
    "cached UI denies expired export before server cleanup",
  );
  assert(
    (await expiryStudio
      .getByRole("button", { name: "Am Post angehängt" })
      .count()) === 0,
    "cached expired image no longer presented as attached",
  );
  await expiryPage.setViewportSize({ width: 375, height: 1000 });
  await expiryStudio.screenshot({
    path: root + "/screenshots/expired-before-cleanup-375.png",
  });
  await expiryPage.close();
  const projects = await json("/api/projects"),
    pid = projects[0].id,
    base = `/api/projects/${pid}/creative`;
  const upload = await context.request.post(origin + base + "/assets", {
    headers: { origin, "content-type": "image/jpeg" },
    data: logo,
  });
  assert(
    upload.status() === 400,
    "real HTTP rejects PNG bytes spoofed as JPEG",
  );
  const large = await context.request.post(origin + base + "/assets", {
    headers: { origin, "content-type": "image/png" },
    data: Buffer.alloc(3 * 1024 * 1024 + 1),
  });
  assert(large.status() === 413, "HTTP bridge enforces 3 MiB upload cap");
  const unauthed = await browser.newContext();
  const unauth = await unauthed.request.get(origin + base);
  assert(
    unauth.status() === 401,
    "private media API requires a verified session",
  );
  await unauthed.close();
  const asset = (await json(base)).assets.at(-1);
  const storageProbe = await context.request.get(
    origin +
      "/@fs" +
      tmpdir() +
      "/marketing-creative-marketing_creative_04_browser_qa/.qa-creative-media/" +
      asset.id,
  );
  assert(
    [403, 404].includes(storageProbe.status()),
    "Vite refuses private QA media filesystem paths",
  );
  await page.getByRole("tab", { name: "3 Posts", exact: true }).click();
  const editor = page.getByRole("textbox", { name: /^Beitrag 1/ });
  await editor.fill(
    (await editor.inputValue()) +
      "\n\nSynthetische QA-Änderung für den Freigabetest.",
  );
  assert(
    await studio
      .getByRole("button", { name: "Mock-Bild erstellen", exact: true })
      .isDisabled(),
    "unsaved Pack edits disable creative admission",
  );
  await page
    .getByRole("button", { name: "Änderungen speichern", exact: true })
    .click();
  await studio
    .getByText("Grundlage geändert. Neuen Entwurf erstellen.")
    .waitFor();
  assert(
    await studio
      .getByRole("button", { name: "Demo-Bild + Nachweis exportieren" })
      .isDisabled(),
    "new saved text version invalidates prior creative approval and export",
  );
  await studio.screenshot({ path: root + "/screenshots/stale-review-375.png" });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page
    .getByRole("button", { name: "Nutzung & Plan", exact: true })
    .click();
  await page.getByText(/2 von 4 Packs verfügbar/, { exact: true }).waitFor();
  checks.push(
    "existing text quota remains unchanged by image creation and export",
  );
  for (const width of [1440, 768, 390, 375]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto(origin + "/");
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: `${root}/screenshots/green-landing-${width}.png`,
    });
    assert(
      !(await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      )),
      `unchanged green landing no overflow ${width}`,
    );
  }
  // Independent audit: use a SECOND real Better Auth session, never a claimed identity header.
  const other = await browser.newContext();
  const email = `audit-tenant-${randomUUID()}@example.test`;
  const password = "Synthetic-acceptance-only-2026!";
  const signup = await other.request.post(origin + "/api/auth/sign-up/email", {
    headers: { origin },
    data: { name: "Synthetische zweite Organisation", email, password },
  });
  assert(
    signup.ok(),
    "second synthetic tenant signup uses local-only Better Auth",
  );
  let verify;
  for (const file of await readdir(".qa-mail")) {
    const m = JSON.parse(await readFile(".qa-mail/" + file, "utf8"));
    if (m.to === email && m.kind === "verify") verify = m;
  }
  assert(
    !!verify && new URL(verify.url).origin === origin,
    "second tenant verification remains in the local file sink",
  );
  await other.request.get(verify.url);
  const signin = await other.request.post(origin + "/api/auth/sign-in/email", {
    headers: { origin },
    data: { email, password },
  });
  assert(signin.ok(), "second tenant authenticates independently");
  const created = await other.request.post(origin + "/api/projects", {
    headers: { origin },
    data: { name: "Zweite synthetische QA-Organisation" },
  });
  assert(created.ok(), "second tenant owns a separate project");
  const secondProject = await created.json();
  const current = await json(base),
    assetId = current.assets.at(-1).id;
  for (const target of [
    base,
    base + "/assets/" + assetId,
    base +
      "/jobs/" +
      files.find((f) => f.endsWith(".png")).slice("DEMO-creative-".length, -4) +
      "/output",
  ]) {
    const forbidden = await other.request.get(origin + target, {
      headers: {
        "x-user-id": "synthetic-forged-identity",
        "x-organization-id": pid,
      },
    });
    assert(
      forbidden.status() === 404,
      "cross-tenant direct route denied: " +
        target.replace(pid, "PROJECT").replace(assetId, "ASSET"),
    );
  }
  const borrowed = await other.request.get(
    origin + `/api/projects/${secondProject.id}/creative/assets/${assetId}`,
  );
  assert(
    borrowed.status() === 404,
    "asset ID cannot be borrowed into another tenant's own project",
  );
  const mutate = await other.request.post(
    origin + base + "/assets/" + assetId + "/delete",
    {
      headers: { origin },
      data: { expectedRevision: current.assets.at(-1).revision },
    },
  );
  assert(
    mutate.status() === 404,
    "cross-tenant deletion denied before mutation",
  );
  await other.close();
  const beforeDelete = await context.request.get(
    origin + base + "/assets/" + assetId,
  );
  assert(
    beforeDelete.ok(),
    "authorized owner can directly preview the source asset",
  );
  await json(base + "/assets/" + assetId + "/delete", {
    expectedRevision: current.assets.at(-1).revision,
  });
  const afterDelete = await context.request.get(
    origin + base + "/assets/" + assetId,
  );
  assert(
    afterDelete.status() === 404,
    "deleted asset cannot be fetched directly, even by its owner",
  );
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(origin + "/auth");
  await page
    .getByRole("button", { name: "Marketing-Packs", exact: true })
    .click();
  await page
    .getByRole("button", { name: /· Demo · Entwurf/ })
    .first()
    .click();
  await studio
    .locator("summary")
    .filter({ hasText: "Datenschutz & lokale Löschung" })
    .click();
  await studio
    .getByRole("checkbox", {
      name: "Ich möchte die lokalen Creative-Daten einschließlich ihrer Historie löschen.",
    })
    .check();
  await studio
    .getByRole("button", { name: "Creative-Daten endgültig löschen" })
    .click();
  await studio
    .getByText(/Creative-Daten und historische Freigaben gelöscht/)
    .waitFor();
  const erased = await json(base);
  assert(
    erased.assets.length === 0 &&
      erased.jobs.length === 0 &&
      !!erased.erasure.completedAt,
    "owner erasure removes Creative metadata and confirms completed local cleanup",
  );
  assert(
    (
      await page.getByRole("textbox", { name: /^Beitrag 1/ }).inputValue()
    ).includes("Synthetische QA-Änderung"),
    "Creative erasure preserves existing v1 Pack content",
  );
  for (const width of [1440, 375]) {
    await page.setViewportSize({ width, height: 1000 });
    await studio.screenshot({
      path: `${root}/screenshots/erasure-complete-${width}.png`,
    });
  }
  assert(external.length === 0, "no external browser requests were attempted");
  assert(errors.length === 0, "no browser JavaScript errors");
  await writeFile(
    root + "/browser-results.json",
    JSON.stringify(
      {
        status: "PASS",
        exportFiles: files,
        reviewedBinding: meta.snapshot,
        outputHash: meta.outputHash,
        checks,
        axe,
        errors,
        external,
        provider: "mock",
        widths: [1440, 768, 390, 375],
      },
      null,
      2,
    ),
  );
  console.log(
    `CREATIVE_BROWSER_PASS checks=${checks.length} widths=1440,768,390,375`,
  );
} catch (error) {
  console.error(
    "Visible errors",
    await page.getByRole("alert").allTextContents(),
  );
  await page.screenshot({ path: root + "/browser-failure.png" });
  throw error;
} finally {
  await browser.close();
}
