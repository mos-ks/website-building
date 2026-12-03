// Check a built page the way a visitor meets it. Serves a folder (or opens a URL) in headless
// Chromium and reports: sideways scroll at any width from 320 to 1440, words missing without script,
// text hidden or animations still running under reduced motion, text left faded in a capture that does not
// scroll (a full-page screenshot, a link preview, print), heading levels that skip (an h3 with no h2 above it)
// or a page without exactly one h1, a hero row that runs past the first screen at 1280x800 or 1440x900, text smaller than 12px, a cream page or a coloured stripe down one side of a box, font CDN requests, failed requests and console errors. Notes headings whose line breaks differ under text-wrap balance and pretty, at 390 and 1440px,
// with both versions. Saves a desktop, a full-page and a phone screenshot beside the folder. Exits 1 when it
// finds a fault.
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
    const skip = "script, style, noscript, template, [hidden], [aria-hidden=true], dialog:not([open]), details:not([open]), button, [role=button], label";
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
    if (own.length < 3 || el.closest("script, style, noscript, template, [hidden], [aria-hidden=true], dialog:not([open])")) continue;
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

// Two marks of a generated page, measured on the computed styles of the light theme: a cream or beige page (warm
// near-white, red channel at least 4 above blue) and a coloured stripe down one side of a box (a side border 2px or
// wider on a box with no other border, or an inset shadow offset sideways without blur).
const GENERATED_MARKS = () => {
  const rgb = (c) => (c.match(/[\d.]+/g) || []).map(Number);
  const page = [document.body, document.documentElement].map((e) => rgb(getComputedStyle(e).backgroundColor)).find((c) => c.length >= 3 && (c[3] ?? 1) > 0);
  const cream = page && page[0] >= 235 && page[0] - page[2] >= 4 ? `rgb(${page.slice(0, 3).join(", ")})` : null;
  const stripes = new Set();
  for (const el of document.body.querySelectorAll("*")) {
    const r = el.getBoundingClientRect();
    if (r.width < 8 || r.height < 8) continue;
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden") continue;
    const w = (side) => (cs[`border${side}Style`] === "none" ? 0 : parseFloat(cs[`border${side}Width`]));
    const [t, ri, b, l] = ["Top", "Right", "Bottom", "Left"].map(w);
    const side = (l >= 2 && ri < 1) || (ri >= 2 && l < 1);
    const shadow = /inset/.test(cs.boxShadow) && cs.boxShadow.split(/,(?![^(]*\))/).some((x) => {
      if (!/inset/.test(x)) return false;
      const n = x.replace(/rgba?\([^)]*\)/, "").match(/-?[\d.]+px/g)?.map(parseFloat) || [];
      return Math.abs(n[0] || 0) >= 2 && (n[1] || 0) === 0 && (n[2] || 0) === 0;
    });
    if ((side && t < 1 && b < 1) || shadow) {
      const cls = typeof el.className === "string" && el.className.trim() ? "." + el.className.trim().split(/\s+/)[0] : "";
      stripes.add(el.tagName.toLowerCase() + cls);
    }
  }
  // The stylesheets too, for boxes that only show later (a sent message, an error, an open row).
  const px = (v) => parseFloat(v) || 0;
  const walk = (rules) => {
    for (const rule of rules) {
      if (rule.cssRules && !rule.style) { walk(rule.cssRules); continue; }
      const st = rule.style;
      if (!st) continue;
      // A shorthand with var() leaves its longhands empty in the CSSOM, so read the width from the rule's text then.
      const logical = { Left: "inline-start", Right: "inline-end", Top: "block-start", Bottom: "block-end" };
      const width = (side) => {
        if (st[`border${side}Width`]) return st[`border${side}Style`] === "none" ? 0 : px(st[`border${side}Width`]);
        const name = `border-(?:${side.toLowerCase()}|${logical[side]})`;
        const m = st.cssText.match(new RegExp(String.raw`${name}(?:-width)?\s*:\s*([\d.]+)px`));
        return m && !new RegExp(String.raw`${name}[^;]*\bnone\b`).test(st.cssText) ? px(m[1]) : 0;
      };
      const on = (side) => width(side) >= 2;
      const off = (side) => width(side) < 1;
      const side = (on("Left") && off("Right")) || (on("Right") && off("Left"));
      const shadow = /inset/.test(st.boxShadow) && st.boxShadow.split(/,(?![^(]*\))/).some((x) => {
        if (!/inset/.test(x)) return false;
        const n = x.replace(/(rgba?|hsla?|oklch|color-mix|var)\([^)]*\)/g, "").match(/-?[\d.]+px/g)?.map(parseFloat) || [];
        return Math.abs(n[0] || 0) >= 2 && (n[1] || 0) === 0 && (n[2] || 0) === 0;
      });
      // A ::before or ::after is a stripe only when it spans its box (top and bottom set, or full height); a short
      // tick beside a list item is a bullet.
      const pseudo = /::?(before|after)\b/.test(rule.selectorText || "");
      const spans = !pseudo || (st.top && st.bottom) || /^(100%|auto)$/.test(st.height) || /\binset\s*:/.test(st.cssText);
      if (((side && off("Top") && off("Bottom")) || shadow) && spans) stripes.add(rule.selectorText);
      if (rule.cssRules) walk(rule.cssRules);
    }
  };
  for (const sheet of document.styleSheets) {
    try { walk(sheet.cssRules); } catch {}
  }
  return { cream, stripes: [...stripes] };
};

// Heading outline as a screen reader lists it: every h1 to h6 outside aria-hidden, in document order. Returns
// the number of h1s and each heading that goes more than one level deeper than the one before it.
const HEADING_ORDER = () => {
  const hs = [...document.querySelectorAll("h1, h2, h3, h4, h5, h6")].filter((h) => !h.closest("[aria-hidden='true']"));
  const skips = [];
  let prev = 0;
  for (const h of hs) {
    const level = Number(h.tagName[1]);
    if (level > prev + 1) skips.push(`h${level} "${h.textContent.trim().replace(/\s+/g, " ").slice(0, 40)}" after ${prev ? `h${prev}` : "the start"}`);
    prev = level;
  }
  return { h1: hs.filter((h) => h.tagName === "H1").length, skips };
};

// The hero row: the smallest box that holds both the h1 and the hero's control (the first range input or
// slider), else the h1's block under body or main. Returns where it ends on the page against the window height,
// and its tallest child column, so a fault can say which side runs on.
const HERO_FIT = () => {
  const h1 = document.querySelector("h1");
  if (!h1) return null;
  const control = document.querySelector("input[type='range'], [role='slider']");
  let box = h1;
  if (control) while (box && !box.contains(control)) box = box.parentElement;
  else while (box.parentElement && !/^(BODY|MAIN)$/.test(box.parentElement.tagName)) box = box.parentElement;
  if (!box || box === document.body || box === document.documentElement) return null;
  const name = (el) => `${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}${el.classList.length ? "." + [...el.classList].join(".") : ""}`;
  // A grid or flex row stretches its columns to the same height, so compare where each column's content ends.
  const end = (el) => Math.max(el.getBoundingClientRect().top, ...[...el.children].map((c) => c.getBoundingClientRect().bottom));
  let tallest = null;
  for (let row = box; row && !tallest; row = row.children.length === 1 ? row.children[0] : null) {
    const cols = [...row.children].filter((c) => c.getBoundingClientRect().height > 0);
    if (cols.length > 1) tallest = cols.reduce((a, b) => (end(b) > end(a) ? b : a));
  }
  return { box: name(box), bottom: Math.round(box.getBoundingClientRect().bottom + scrollY), height: innerHeight, tallest: tallest ? name(tallest) : null };
};

// Visible text set smaller than 12px (codes and figures included), grouped by size with a few samples. Fitting a
// panel by shrinking type is the usual cause; screen-reader-only text is skipped.
const SMALL_TEXT = () => {
  const found = {};
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.data.trim()) continue;
    const el = n.parentElement;
    const style = getComputedStyle(el);
    if (style.visibility === "hidden" || !el.getClientRects().length || el.closest("[aria-hidden='true'], .sr-only, .visually-hidden")) continue;
    const r = el.getBoundingClientRect();
    if (r.width <= 1 || r.height <= 1) continue;
    const size = Math.round(parseFloat(style.fontSize) * 10) / 10;
    if (size >= 12) continue;
    (found[size] ??= []).push(n.data.trim().replace(/\s+/g, " ").slice(0, 30));
  }
  return Object.entries(found).map(([size, texts]) => `${size}px (${texts.length}): "${texts.slice(0, 3).join('", "')}"`);
};

// Every visible h1 to h3 with its lines as rendered: words grouped by the line box they sit on.
const HEADING_LINES = () => {
  const out = [];
  for (const h of document.querySelectorAll("h1, h2, h3")) {
    const style = getComputedStyle(h);
    if (!h.getBoundingClientRect().width || style.visibility === "hidden") continue;
    const rows = [];
    const walker = document.createTreeWalker(h, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      for (const m of n.data.matchAll(/\S+/g)) {
        const r = document.createRange();
        r.setStart(n, m.index);
        r.setEnd(n, m.index + m[0].length);
        const rect = r.getClientRects()[0];
        if (!rect) continue;
        const row = rows.find((x) => Math.abs(x.top - rect.top) < 4);
        if (row) row.words.push(m[0]);
        else rows.push({ top: rect.top, words: [m[0]] });
      }
    }
    out.push({ text: h.textContent.trim().replace(/\s+/g, " "), wrap: style.textWrapStyle || style.textWrap, lines: rows.map((x) => x.words.join(" ")) });
  }
  return out;
};

// Where text-wrap balance and pretty break a heading differently, both versions, so the one that breaks at
// phrase boundaries can be chosen by reading them, not by a blanket rule.
async function wrapChoices(context, width) {
  const pg = await context.newPage();
  await pg.goto(url, { waitUntil: "networkidle" });
  await pg.evaluate(() => document.fonts.ready);
  const used = await pg.evaluate(HEADING_LINES);
  const take = async (wrap) => {
    // Through the CSSOM, which a strict Content-Security-Policy (style-src 'self') allows; a style tag it blocks.
    await pg.evaluate((w) => { for (const h of document.querySelectorAll("h1, h2, h3")) h.style.setProperty("text-wrap", w, "important"); }, wrap);
    await pg.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    return pg.evaluate(HEADING_LINES);
  };
  const balance = await take("balance");
  const pretty = await take("pretty");
  await pg.close();
  const out = [];
  for (const b of balance) {
    const p = pretty.find((x) => x.text === b.text);
    if (!p || b.lines.join("|") === p.lines.join("|")) continue;
    const now = used.find((x) => x.text === b.text)?.wrap ?? "?";
    out.push(`${width}px, page uses ${now}: balance "${b.lines.join(" / ")}" | pretty "${p.lines.join(" / ")}"`);
  }
  return out;
}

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
const marks = await page.evaluate(GENERATED_MARKS);
if (marks.cream) faults.push(`the light page is cream (${marks.cream}), the reflex surface of generated sites: take a near-white whose red and blue differ by 3 or less, tinted from the product's world (kit/system.md, Ground)`);
if (marks.stripes.length) faults.push(`a coloured stripe runs down one side of ${marks.stripes.length} kinds of box: ${marks.stripes.slice(0, 4).join(", ")}. Mark them with a tint, a full hairline, an icon or a label instead`);
const faded = await page.evaluate(FADED_TEXT);
if (faded.length) faults.push(`before any scroll ${faded.length} texts are faded below 60%, so a full-page screenshot, link preview or print shows them washed out: "${faded.slice(0, 3).join('", "')}". Develop marks and lines, not words`);
const outline = await page.evaluate(HEADING_ORDER);
if (outline.h1 !== 1) faults.push(`the page has ${outline.h1} h1 headings; it needs exactly one`);
if (outline.skips.length) faults.push(`heading levels skip ${outline.skips.length} times, so screen-reader heading navigation loses the outline: ${outline.skips.slice(0, 3).join("; ")}. Use the next level down and style it with a class`);
const words = ((await page.evaluate(() => document.body.innerText)).match(/\S+/g) || []).length;
const small = await page.evaluate(SMALL_TEXT);
if (small.length) faults.push(`text smaller than 12px: ${small.join("; ")}. Fit a dense panel with spacing and one line per row, not with smaller type`);
for (const [w, h] of [[1440, 900], [1280, 800]]) {
  await page.setViewportSize({ width: w, height: h });
  await page.evaluate(() => window.scrollTo(0, 0));
  const fit = await page.evaluate(HERO_FIT);
  if (fit && fit.bottom > fit.height) faults.push(`at ${w}x${h} the hero row (${fit.box}) ends at ${fit.bottom}px, ${fit.bottom - fit.height}px below the first screen${fit.tallest ? `; the tallest part is ${fit.tallest}` : ""}. Give each row one line and tighten the panel, keep every row that needs action and the grouping, and fold only the rows that need nothing into one line`);
}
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
const wraps = await wrapChoices(phone, 390);
await phone.close();
const wide1440 = await browser.newContext({ viewport: { width: 1440, height: 900 } });
wraps.push(...await wrapChoices(wide1440, 1440));
await wide1440.close();
if (wraps.length) notes.push(`headings that break differently under text-wrap balance and pretty; keep whichever breaks at phrase boundaries:\n  ${wraps.join("\n  ")}`);

const noJs = await browser.newContext({ viewport: { width: 1440, height: 900 }, javaScriptEnabled: false });
const p3 = await noJs.newPage();
await p3.goto(url, { waitUntil: "load" });
const wordsNoJs = ((await p3.evaluate(() => document.body.innerText)).match(/\S+/g) || []).length;
const hiddenNoJs = await p3.evaluate(HIDDEN_TEXT);
if (wordsNoJs < words * 0.9) faults.push(`without script the page shows ${wordsNoJs} of ${words} words`);
if (hiddenNoJs.length) notes.push(`without script these texts stay hidden; fine only if they belong to a control that needs script: ${hiddenNoJs.map((s) => `"${s}"`).join(", ")}`);
await noJs.close();

// The same load and scroll with and without reduced motion: a text counts only when reduced motion is what hides it,
// not a responsive alternate (a short label kept for narrow screens) or a control the browser cannot run here.
async function scrolledThrough(reducedMotion) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion });
  const p = await context.newPage();
  await p.goto(url, { waitUntil: "networkidle" });
  await p.waitForTimeout(1500);
  for (let y = 0; y < 6; y++) {
    await p.mouse.wheel(0, 700);
    await p.waitForTimeout(150);
  }
  const running = await p.evaluate(() => document.getAnimations()
    .filter((a) => a.playState === "running" && a.effect?.getComputedTiming().duration > 0)
    .map((a) => a.animationName || a.transitionProperty || a.constructor.name));
  const hidden = await p.evaluate(HIDDEN_TEXT);
  await context.close();
  return { running, hidden };
}
const calm = await scrolledThrough("reduce");
const moving = await scrolledThrough("no-preference");
const hiddenCalm = calm.hidden.filter((t) => !moving.hidden.includes(t));
if (calm.running.length) faults.push(`under reduced motion ${calm.running.length} animations still run: ${[...new Set(calm.running)].slice(0, 5).join(", ")}`);
if (hiddenCalm.length) faults.push(`under reduced motion ${hiddenCalm.length} texts stay hidden that show without it, e.g. "${hiddenCalm[0]}"`);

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
