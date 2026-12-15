import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve } from "node:path";
import assert from "node:assert/strict";
import { chromium } from "playwright";
const types = {
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".html": "text/html",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".webmanifest": "application/manifest+json",
};
const server = createServer(async (req, res) => {
  try {
    const pathname = new URL(req.url, "http://localhost").pathname;
    const file = pathname.replace(/^\/matan1-coach\//, "") || "index.html";
    if (
      !/^[a-z0-9/_\-\.]+$/i.test(file) ||
      file.includes("..") ||
      file.startsWith("/")
    )
      throw Error("invalid");
    const bytes = await readFile(resolve("docs", file));
    res.writeHead(200, {
      "Content-Type": types[extname(file)] || "text/plain",
    });
    res.end(bytes);
  } catch {
    res.writeHead(404);
    res.end();
  }
});
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "msedge",
  headless: true,
});
try {
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const base =
    process.argv[2] ||
    "http://127.0.0.1:" + server.address().port + "/matan1-coach/";
  const page = await browser.newPage({
    viewport: { width: 1440, height: 960 },
  });
  page.setDefaultTimeout(7000);
  const issues = [];
  page.on("pageerror", (e) => {
    issues.push(String(e));
    console.log(e);
  });
  page.on("response", (r) => {
    if (r.status() >= 400) issues.push(r.url() + " " + r.status());
  });
  const click = (action) =>
    page
      .locator('[data-do="' + action + '"]')
      .first()
      .click();
  async function go(route) {
    await page.goto(base + "#" + route);
    await page.waitForTimeout(90);
    assert.ok(await page.locator("main").innerText(), route);
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth + 1,
      ),
      false,
      "Overflow on " + route,
    );
  }
  const snap = async (file) => {
    if (process.env.SNAP_DIR)
      await page.screenshot({
        path: resolve(process.env.SNAP_DIR, file + ".png"),
      });
  };
  await page.goto(base);
  await page.waitForSelector("#torus");
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(
    () => navigator.serviceWorker.controller != null,
    null,
    { timeout: 30000 },
  );
  await snap("desktop");
  assert.ok((await page.locator(".daily .eq").boundingBox()).height > 15);
  await page.setViewportSize({ width: 390, height: 844 });
  await snap("mobile");
  await page.locator(".hero a").click();
  await click("learn:1");
  await page.reload();
  await page.waitForSelector(".good");
  await go("lesson/48");
  await snap("read");
  await go("task/v7");
  await page.fill("#answer", "1");
  await click("submit");
  await page.waitForSelector(".warning#feedback");
  await page.fill("#answer", "1/2");
  await click("submit");
  await page.waitForSelector(".success");
  await click("star:v7");
  await go("cards");
  await click("flip");
  await click("recall:yes");
  await go("sim/ikr/past");
  await click("start:ikr");
  await page.fill('[data-answer="v7"]', "0.5");
  await page.reload();
  await page.waitForSelector("#clock");
  assert.equal(await page.locator('[data-answer="v7"]').inputValue(), "0.5");
  await click("finish");
  await click("confirm");
  await page.waitForSelector('[data-do="mark:0:v7:yes"]');
  await go("sim/exam");
  await click("start:exam");
  assert.equal(await page.locator(".part").count(), 4);
  await click("finish");
  await click("confirm");
  await page.context().setOffline(true);
  await page.reload();
  await page.waitForSelector("aside .status", { state: "attached" });
  await go("test");
  assert.equal(await page.locator(".problem").count(), 10);
  await snap("paper");
  await page.locator('a[href="#task/p5"]').click();
  await page.waitForSelector(".exercise");
  await page.locator('a[href="#test/5"]').click();
  await page.waitForSelector(".problem");
  assert.equal(await page.locator(".problem").count(), 12);
  await go("sim/test");
  await click("start:test");
  assert.equal(await page.locator(".part").count(), 10);
  await page.fill('[data-answer="p10"]', "2*pi*sqrt(2)");
  await click("finish");
  await click("confirm");
  await page.waitForSelector('[data-do="mark:0:p10:yes"]');
  assert.ok(
    (await page.locator('[data-id="p10"]').innerText()).includes("Зачтено"),
  );
  await go("sim/test/new");
  await click("start:test");
  for (let n = 1; n <= 10; n++)
    assert.equal(await page.locator('[data-id^="p' + n + '-"]').count(), 1);
  await click("finish");
  await click("confirm");
  for (let route of [
    "home",
    "theory",
    "theory/8",
    "lesson/87",
    "guide",
    "tkr",
    "ikr",
    "practice",
    "practice/all/5",
    "task/v11",
    "exam",
    "exam/test",
    "sim",
    "cards",
    "plan",
    "stats",
    "settings",
  ])
    await go(route);
  await click("theme");
  await go("home");
  await snap("night");
  await click("search");
  await page.fill("#query", "дарбу");
  assert.ok((await page.locator("#matches a").count()) >= 2);
  assert.deepEqual(issues, []);
  console.log(
    "Passed",
    base,
    "mobile, desktop, practice, cards, timer, offline, search",
  );
} finally {
  await browser.close();
  server.close();
}
