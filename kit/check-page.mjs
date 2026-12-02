// Check a built page the way a visitor meets it. Serves a folder (or opens a URL) in headless
// Chromium and reports: sideways scroll at any width from 320 to 1440, words missing without script,
// text hidden or animations still running under reduced motion, text left faded in a capture that does not
// scroll (a full-page screenshot, a link preview, print), font CDN requests, failed requests and console
// errors. Saves a desktop, a full-page and a phone screenshot beside the folder. Exits 1 when it finds a fault.
//
// Usage: node check-page.mjs <folder with index.html | http://url> [--shots <dir>]
// Needs Playwright: `npm i -D playwright && npx playwright install chromium` in the project.
import { createRequire } from "node:module";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

async function loadChromium() {
  try {
    // The project's own node_modules first, then NODE_PATH (a global install).
    return createRequire(path.join(process.cwd(), "x.js"))("playwright").chromium;
  } catch {}
  try {
    return (await import("playwright")).chromium;
  } catch {
    console.error("Playwright is not installed here. Run: npm i -D playwright && npx playwright install chromium");
    process.exit(2);
  }
}

const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript",
  ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg",
  ".webp": "image/webp", ".avif": "image/avif", ".woff2": "font/woff2", ".ico": "image/x-icon" };

function serve(root) {
  const server = http.createServer((req, res) => {
    let rel = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (rel.endsWith("/")) rel += "index.html";
    const file = path.join(root, rel);
    if (!file.startsWith(root) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      res.writeHead(404).end("not found");
      return;
    }
    res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((ok) => server.listen(0, "127.0.0.1", () => ok(server)));
}

// Elements with their own text that a visitor cannot see: opacity 0, visibility hidden or display none
// on the element or an ancestor, while the element sits inside the page's main content.
const HIDDEN_TEXT = () => {
  const out = [];
  for (const el of document.body.querySelectorAll("*")) {
    const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim())
      .filter(Boolean).join(" ");
    // Controls a calm or scriptless page may leave out on purpose (play, replay) are not content.
    const skip = "noscript, template, [hidden], [aria-hidden=true], dialog:not([open]), details:not([open]), button, [role=button], label";
    if (own.length < 3 || el.closest(skip)) continue;
    let node = el;
    let hidden = false;
    while (node && node !== document.body) {
      const s = getComputedStyle(node);
      if (s.display === "none" || s.visibility === "hidden" || Number(s.opacity) === 0) {
        hidden = true;
        break;
      }
      node = node.parentElement;
    }
    if (hidden) out.push(own.slice(0, 60));
  }
  return out;
};

// Texts drawn at under 60% strength: the product of the element's and its ancestors' opacity. A scroll-tied
// fade that waits for the visitor leaves its texts like this in any capture that does not scroll.
const FADED_TEXT = () => {
  const out = [];
  for (const el of document.body.querySelectorAll("*")) {
    const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim())
      .filter(Boolean).join(" ");
    if (own.length < 3 || el.closest("noscript, template, [hidden], [aria-hidden=true], dialog:not([open])")) continue;
    let node = el;
    let strength = 1;
    let shown = true;
    while (node && node !== document.body) {
      const s = getComputedStyle(node);
      if (s.display === "none" || s.visibility === "hidden") shown = false;
      strength *= Number(s.opacity);
      node = node.parentElement;
    }
    if (shown && strength > 0 && strength < 0.6) out.push(own.slice(0, 60));
  }
  return out;
};

const target = process.argv[2];
if (!target) {
  console.error("Usage: node check-page.mjs <folder with index.html | http://url> [--shots <dir>]");
  process.exit(2);
}
const shotsArg = process.argv.indexOf("--shots");
let server = null;
let url = target;
let shots = shotsArg > 0 ? process.argv[shotsArg + 1] : null;
if (!/^https?:/.test(target)) {
  const root = path.resolve(target);
  if (!fs.existsSync(path.join(root, "index.html"))) {
    console.error(`No index.html in ${root}`);
    process.exit(2);
  }
  server = await serve(root);
  url = `http://127.0.0.1:${server.address().port}/`;
  shots ??= path.dirname(root);
}

const chromium = await loadChromium();
const browser = await chromium.launch({ headless: true });
const faults = [];
const notes = [];

const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
page.on("console", (m) => m.type() === "error" && faults.push(`console error: ${m.text().slice(0, 160)}`));
page.on("request", (r) => /fonts\.googleapis|fonts\.gstatic|use\.typekit|fonts\.bunny/.test(r.url()) && faults.push(`font CDN request: ${r.url()}`));
page.on("requestfailed", (r) => faults.push(`failed request: ${r.url()}`));
await page.goto(url, { waitUntil: "networkidle" });
await page.waitForTimeout(1000);
if (shots) await page.screenshot({ path: path.join(shots, "check-desktop.png") });
if (shots) await page.screenshot({ path: path.join(shots, "check-desktop-full.png"), fullPage: true });
const faded = await page.evaluate(FADED_TEXT);
if (faded.length) faults.push(`before any scroll ${faded.length} texts are faded below 60%, so a full-page screenshot, link preview or print shows them washed out: "${faded.slice(0, 3).join('", "')}". Develop marks and lines, not words`);
const words = ((await page.evaluate(() => document.body.innerText)).match(/\S+/g) || []).length;
const wide = [];
for (let w = 320; w <= 1440; w += 2) {
  await page.setViewportSize({ width: w, height: 900 });
  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  if (sw > w) wide.push(`${w}px (${sw - w}px too wide)`);
}
if (wide.length) {
  await page.setViewportSize({ width: Number.parseInt(wide[0], 10), height: 900 });
  const culprits = await page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    return [...document.body.querySelectorAll("*")]
      .filter((el) => el.getBoundingClientRect().right > vw + 0.5)
      .slice(0, 5)
      .map((el) => `${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}${el.classList.length ? "." + [...el.classList].join(".") : ""}`);
  });
  faults.push(`sideways scroll at ${wide.length} widths, first ${wide[0]}; wider than the window: ${culprits.join(", ")}`);
}
await ctx.close();

const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
const p2 = await phone.newPage();
await p2.goto(url, { waitUntil: "networkidle" });
await p2.waitForTimeout(1000);
if (shots) await p2.screenshot({ path: path.join(shots, "check-phone.png") });
await phone.close();

const noJs = await browser.newContext({ viewport: { width: 1440, height: 900 }, javaScriptEnabled: false });
const p3 = await noJs.newPage();
await p3.goto(url, { waitUntil: "load" });
const wordsNoJs = ((await p3.evaluate(() => document.body.innerText)).match(/\S+/g) || []).length;
const hiddenNoJs = await p3.evaluate(HIDDEN_TEXT);
if (wordsNoJs < words * 0.9) faults.push(`without script the page shows ${wordsNoJs} of ${words} words`);
if (hiddenNoJs.length) notes.push(`without script these texts stay hidden; fine only if they belong to a control that needs script: ${hiddenNoJs.map((s) => `"${s}"`).join(", ")}`);
await noJs.close();

const calm = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
const p4 = await calm.newPage();
await p4.goto(url, { waitUntil: "networkidle" });
await p4.waitForTimeout(1500);
for (let y = 0; y < 6; y++) {
  await p4.mouse.wheel(0, 700);
  await p4.waitForTimeout(150);
}
const running = await p4.evaluate(() => document.getAnimations()
  .filter((a) => a.playState === "running" && a.effect?.getComputedTiming().duration > 0)
  .map((a) => a.animationName || a.transitionProperty || a.constructor.name));
const hiddenCalm = await p4.evaluate(HIDDEN_TEXT);
if (running.length) faults.push(`under reduced motion ${running.length} animations still run: ${[...new Set(running)].slice(0, 5).join(", ")}`);
if (hiddenCalm.length) faults.push(`under reduced motion ${hiddenCalm.length} texts stay hidden, e.g. "${hiddenCalm[0]}"`);
await calm.close();

await browser.close();
server?.close();
notes.push(`${words} words, ${wordsNoJs} without script`);
if (shots) notes.push(`screenshots: ${["check-desktop.png", "check-desktop-full.png", "check-phone.png"].map((f) => path.join(shots, f)).join(", ")}`);
for (const n of notes) console.log(n);
if (faults.length) {
  console.log(`\n${faults.length} fault(s):`);
  for (const f of [...new Set(faults)]) console.log(`- ${f}`);
  process.exit(1);
}
console.log("\nNo faults found. Still look at the screenshots yourself.");
