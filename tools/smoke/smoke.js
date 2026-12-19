// Dit Dah Dojo smoke test: opens the app on a simulated iPhone 13 in headless Chrome and walks
// through every tab and the main flows, failing on any page error or broken step.
//
//   node tools/smoke/smoke.js
//
// Needs Playwright and Chrome. Set PLAYWRIGHT to the playwright package path and CHROME to the
// browser if they aren't found on their own (defaults: require("playwright"), /usr/bin/google-chrome).
"use strict";
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium, devices } = require(process.env.PLAYWRIGHT || "playwright");

const ROOT = path.join(__dirname, "../..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".json": "application/json", ".webmanifest": "application/manifest+json" };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(new URL(req.url, "http://x").pathname).replace(/\/$/, "/index.html"));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "Content-Type": TYPES[path.extname(p)] || "application/octet-stream" });
  fs.createReadStream(p).pipe(res);
});

let failed = 0;
const ok = (cond, what) => { console.log(`${cond ? "✓" : "✗"} ${what}`); if (!cond) failed++; };

(async () => {
  await new Promise((r) => server.listen(0, r));
  const url = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", args: ["--autoplay-policy=no-user-gesture-required"] });
  const ctx = await browser.newContext({ ...devices["iPhone 13"], serviceWorkers: "block" });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|news\.json|wikipedia/i.test(m.text())) errors.push(m.text()); });
  // no network for news: Sleep falls back to stories
  await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());

  await page.goto(url);
  await page.waitForTimeout(400);
  const tab = async (t) => { await page.click(`.tabs button[data-tab="${t}"]`); await page.waitForTimeout(150); };
  const S = () => page.evaluate(() => JSON.parse(JSON.stringify(S)));

  // ---- Copy
  await tab("copy");
  await page.evaluate(() => { copyText = "KMKMK MKMKM"; });
  await page.fill("#copyInput", "KMKMK MKMKM");
  await page.click("#copyCheck");
  ok((await page.textContent("#copyResult")).includes("100%"), "Copy: a perfect copy scores 100%");
  ok((await S()).xp > 0, "Copy: XP is paid");

  // ---- QSO
  await tab("qso");
  await page.click('#qsoPlayer [data-act="quiz"]');
  ok(await page.isVisible("#quizCard"), "QSO: quiz opens");
  for (let i = 0; i < 8; i++) { const b = await page.$(`#quiz .q[data-n="${i}"] .opts button`); if (b) await b.click(); }
  ok((await page.textContent("#quiz")).match(/\d\/\d/), "QSO: quiz shows a score");

  // ---- Games
  await tab("games");
  await page.click("#rxStart");
  ok((await page.textContent("#rxStart")).includes("Stop"), "Reflex: starts");
  await page.click("#rxStart");
  await page.click('#gameMode button[data-v="sprint"]');
  await page.click("#spGo");
  const call = await page.evaluate(() => SP.call);
  await page.fill("#spInput", call);
  await page.click("#spGo");
  ok((await page.textContent("#spLog")).includes("✅"), "Call Sprint: the right call is logged");
  await page.click('#gameMode button[data-v="key"]');
  const key = await page.$("#skBtn"), box = await key.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  for (const d of [60, 180, 60]) { await page.mouse.down(); await page.waitForTimeout(d); await page.mouse.up(); await page.waitForTimeout(60); }
  await page.waitForTimeout(400);
  ok((await page.textContent("#keyText")).trim().length > 0, "Key: the straight key decodes a letter");

  // ---- Sleep
  await tab("sleep");
  await page.click("#slBike");
  await page.waitForTimeout(600);
  ok(await page.evaluate(() => Sleep.on && !document.getElementById("night").classList.contains("hidden")), "Sleep: Bike ride starts with the night screen");
  await page.evaluate(() => Sleep.stop(false));
  ok(await page.evaluate(() => !Sleep.on), "Sleep: stops");

  // ---- Me
  await tab("me");
  ok((await page.textContent("#stats")).includes("Total XP"), "Me: stats render");
  await page.click("#openSettings");
  ok(await page.evaluate(() => $("#sheet").classList.contains("open")), "Settings: open");
  await page.click("#sheetDone");
  await page.click('#meView button[data-v="chart"]');
  ok((await page.$$("#chart button")).length >= 26, "Me: chart shows the letters");

  // ---- feature checks added with each release live in extra.js
  const extra = path.join(__dirname, "extra.js");
  if (fs.existsSync(extra)) await require(extra)({ page, tab, S, ok });

  ok(errors.length === 0, `No page errors${errors.length ? ": " + errors.join(" | ") : ""}`);
  await browser.close(); server.close();
  console.log(failed ? `\n${failed} check(s) failed` : "\nAll checks passed");
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
