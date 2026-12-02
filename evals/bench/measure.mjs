// Measure each built landing page the same way: serve site/ (falling back to the run folder),
// sweep widths for sideways scroll, count words and hype words, list font CDN requests and
// console errors, and take a desktop and a phone screenshot of the first screen.
// Usage: node measure.mjs <runs folder>/landing-from-brief   (PLAYWRIGHT_PATH: where playwright is installed, if not here)
import { createRequire } from "node:module";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const require = createRequire(path.join(process.env.PLAYWRIGHT_PATH || process.cwd(), "x.js")); // a folder whose node_modules holds playwright
const { chromium } = require("playwright");

const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript",
  ".json": "application/json", ".csv": "text/csv", ".svg": "image/svg+xml", ".png": "image/png",
  ".webp": "image/webp", ".woff2": "font/woff2", ".ico": "image/x-icon" };
const HYPE = ["seamless", "powerful", "unlock", "supercharge", "revolutioni", "game-changing", "game changer",
  "effortless", "cutting-edge", "next-level", "magic", "ai-powered", "smarter", "transform", "empower",
  "streamline", "say goodbye", "never again", "peace of mind", "stress-free"];

function serve(roots) {
  const server = http.createServer((req, res) => {
    let rel = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (rel.endsWith("/")) rel += "index.html";
    for (const root of roots) {
      const file = path.join(root, rel);
      if (file.startsWith(root) && fs.existsSync(file) && fs.statSync(file).isFile()) {
        res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" });
        return fs.createReadStream(file).pipe(res);
      }
    }
    res.writeHead(404).end("not found");
  });
  return new Promise((ok) => server.listen(0, "127.0.0.1", () => ok(server)));
}

async function measure(browser, runDir) {
  const work = path.join(runDir, "work");
  const site = path.join(work, "site");
  if (!fs.existsSync(path.join(site, "index.html"))) return { error: "no site/index.html" };
  const server = await serve([site, work]);
  const url = `http://127.0.0.1:${server.address().port}/`;
  const out = { overflowWidths: [], fontCdn: [], consoleErrors: [], failed: [] };
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  page.on("console", (m) => m.type() === "error" && out.consoleErrors.push(m.text().slice(0, 160)));
  page.on("request", (r) => /fonts\.googleapis|fonts\.gstatic|typekit|fonts\.bunny/.test(r.url()) && out.fontCdn.push(r.url()));
  page.on("requestfailed", (r) => out.failed.push(r.url()));
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(runDir, "shot-desktop.png") });
  await page.screenshot({ path: path.join(runDir, "shot-desktop-full.png"), fullPage: true });
  const text = await page.evaluate(() => document.body.innerText);
  fs.writeFileSync(path.join(runDir, "page-text.txt"), text);
  out.words = (text.match(/\S+/g) || []).length;
  out.hype = HYPE.filter((w) => text.toLowerCase().includes(w));
  out.exclamations = (text.match(/!/g) || []).length;
  out.title = await page.title();
  out.rangeInputs = await page.locator('input[type="range"]').count();
  for (let w = 320; w <= 1440; w += 8) {
    await page.setViewportSize({ width: w, height: 900 });
    const sw = await page.evaluate(() => document.documentElement.scrollWidth);
    if (sw > w) out.overflowWidths.push(w);
  }
  await ctx.close();
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const p2 = await phone.newPage();
  await p2.goto(url, { waitUntil: "networkidle" });
  await p2.waitForTimeout(1500);
  await p2.screenshot({ path: path.join(runDir, "shot-phone.png") });
  await p2.screenshot({ path: path.join(runDir, "shot-phone-full.png"), fullPage: true });
  await phone.close();
  const noJs = await browser.newContext({ viewport: { width: 1440, height: 900 }, javaScriptEnabled: false });
  const p3 = await noJs.newPage();
  await p3.goto(url, { waitUntil: "load" });
  out.wordsWithoutScript = ((await p3.evaluate(() => document.body.innerText)).match(/\S+/g) || []).length;
  await noJs.close();
  server.close();
  return out;
}

const root = process.argv[2];
const browser = await chromium.launch({ headless: true });
const all = {};
const arms = fs.readdirSync(root).filter((d) => !d.startsWith("_") && fs.statSync(path.join(root, d)).isDirectory());
for (const arm of arms.sort()) {
  const armDir = path.join(root, arm);
  for (const run of fs.readdirSync(armDir).sort()) {
    const runDir = path.join(armDir, run);
    try {
      all[`${arm}/${run}`] = await measure(browser, runDir);
    } catch (err) {
      all[`${arm}/${run}`] = { error: String(err).slice(0, 300) };
    }
    fs.writeFileSync(path.join(runDir, "measure.json"), JSON.stringify(all[`${arm}/${run}`], null, 2));
    const m = all[`${arm}/${run}`];
    console.log(arm, run, m.error || `words ${m.words}, hype ${m.hype.length}, overflow at ${m.overflowWidths.length} widths, font CDN ${m.fontCdn.length}, sliders ${m.rangeInputs}, no-JS words ${m.wordsWithoutScript}`);
  }
}
await browser.close();
fs.writeFileSync(path.join(root, "measure.json"), JSON.stringify(all, null, 2));
