// CI-only browser check. Uses a loopback server, never the production origin.
//
// Since the mobile-only web surface (#469), the design-preview routes
// (/landing-preview, /landing-next-preview) redirect to the traveler page.
// This check therefore covers the landing page users actually reach, `/`, and
// verifies that the preview and traveler routes redirect there.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.CITYWALK_PLAYWRIGHT_MODULE || "playwright");
const origin = process.env.CITYWALK_PREVIEW_ORIGIN || "http://127.0.0.1:3100";
const parsed = new URL(origin);
assert.equal(parsed.hostname, "127.0.0.1", "Only the loopback preview may be tested");
assert.equal(parsed.protocol, "http:");
const output = path.resolve(process.env.CITYWALK_PREVIEW_OUTPUT || "artifacts/landing-preview");
await mkdir(output, { recursive: true });

const LANDING_HEADING = /Ihre Geschichte hört man jetzt auf jedem Handy/;

async function horizontalOverflow(page) {
  return page.evaluate(() => [...document.querySelectorAll("main *, header *, footer *")]
    .filter(element => {
      const box = element.getBoundingClientRect();
      return box.width > 0 && (box.left < -1 || box.right > window.innerWidth + 1);
    }).map(element => element.tagName));
}

const browser = await chromium.launch({ headless: true });
const results = [];
try {
  const probe = await browser.newPage();
  for (const route of ["/landing-preview", "/landing-next-preview", "/explore"]) {
    const response = await probe.request.get(`${origin}${route}`, { maxRedirects: 0 });
    assert.equal(response.status(), 307, `${route} redirect status`);
    assert.equal(new URL(response.headers().location ?? "", origin).pathname, "/en/travelers", `${route} redirect target`);
    results.push({ route, status: 307, location: "/en/travelers" });
  }
  await probe.close();

  for (const width of [320, 390, 768, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 1000 } });
    const pageErrors = [];
    page.on("pageerror", error => pageErrors.push(error.message));
    const response = await page.goto(`${origin}/`, { waitUntil: "networkidle" });
    assert.equal(response?.status(), 200, `HTTP at ${width}px`);
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.locator("h1").count(), 1, `Single h1 at ${width}px`);
    assert.equal(await page.getByRole("heading", { level: 1, name: LANDING_HEADING }).count(), 1);
    const robots = await page.locator('meta[name="robots"]').getAttribute("content");
    assert.ok(!robots || !/noindex/i.test(robots), "Landing page must be indexable");
    assert.deepEqual(await horizontalOverflow(page), [], `Horizontal overflow at ${width}px`);
    await page.screenshot({ path: path.join(output, `landing-${width}.png`), fullPage: true });
    assert.deepEqual(pageErrors, [], `Client errors at ${width}px`);
    results.push({ route: "/", width, status: 200, indexable: true, overflow: false });
    await page.close();
  }

  const scaled = await browser.newPage({ viewport: { width: 390, height: 1000 }, reducedMotion: "reduce" });
  await scaled.goto(`${origin}/`, { waitUntil: "networkidle" });
  await scaled.addStyleTag({ content: "html { font-size: 200% !important; }" });
  const reflow = await scaled.evaluate(() => ({
    viewport: innerWidth,
    document: document.documentElement.scrollWidth,
  }));
  await scaled.screenshot({ path: path.join(output, "landing-390-text-200.png"), fullPage: true });
  await writeFile(path.join(output, "reflow-200.json"), JSON.stringify(reflow, null, 2));
  assert.ok(reflow.document <= reflow.viewport + 1, `Reflow at 200% text: ${JSON.stringify(reflow)}`);
  assert.ok(await scaled.getByRole("heading", { level: 1 }).isVisible());
  results.push({ route: "/", width: 390, textScale: "200%", reducedMotion: true });
  await scaled.close();

  const noJs = await browser.newPage({ viewport: { width: 390, height: 1000 }, javaScriptEnabled: false });
  const noJsResponse = await noJs.goto(`${origin}/`, { waitUntil: "load" });
  assert.equal(noJsResponse?.status(), 200);
  assert.ok(await noJs.getByRole("heading", { level: 1, name: LANDING_HEADING }).isVisible());
  await noJs.close();
  results.push({ route: "/", width: 390, javaScriptEnabled: false });

  await writeFile(path.join(output, "checks.json"), JSON.stringify(results, null, 2));
  console.log(JSON.stringify({ result: "passed", checks: results }, null, 2));
} finally {
  await browser.close();
}
