// The hero panel's changing part as an HTML string, for one tolerance. The browser renders it on every
// move of the slider; index.html carries the same string for the resting tolerance (REST), so the page
// is complete without script. tests/check-site.mjs fails when the two differ.
import { check, report, flagged, offTenths, euro, pct, qty, REST, MAX } from "./model.js";

export const LINES = check();

const PLURAL = { kg: " kg", each: "", tray: " trays", bunch: " bunches", litre: " l", tin: " tins", sack: " sacks" };
const PER = { kg: "kg", each: "piece", tray: "tray", bunch: "bunch", litre: "litre", tin: "tin", sack: "sack" };

function why(line) {
  const u = PLURAL[line.unit] ?? ` ${line.unit}`;
  switch (line.kind) {
    case "short":
      return `${qty(line.invoiced)}${u} invoiced, ${qty(line.delivered)}${u} delivered`;
    case "price":
      return `${euro(line.price)} per ${PER[line.unit] ?? line.unit}, agreed ${euro(line.agreed)}`;
    case "twice":
      return `${qty(line.invoiced)}${u} again, delivered once`;
    default:
      return "No agreed price on file";
  }
}

function off(line) {
  if (line.kind === "twice") return "charged twice";
  if (line.kind === "unpriced") return "";
  return `${pct(offTenths(line))} over`;
}

function verdict(line, tol) {
  if (line.kind === "unpriced") return `<span class="v-unpriced">not judged</span>`;
  if (line.on) return `<span class="v-on">${euro(line.cents)}</span>`;
  return `<span class="v-within">within ${pct(tol)}</span>`;
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** One sentence for the slider's value text and the summary. */
export function summary(tol) {
  const r = report(LINES, tol);
  return `${euro(r.cents)} to claim at ${pct(tol)} tolerance: ${plural(r.count, "line", "lines")} in ${plural(r.emails, "claim email", "claim emails")}`;
}

/** The chart: one tick per line the product judged, on a 0 to 20% scale, and the tolerance across it. */
function chart(tol) {
  const judged = LINES.filter((l) => l.kind === "short" || l.kind === "price");
  const ticks = judged
    .map((l) => {
      const x = offTenths(l).toFixed(2);
      const cls = flagged(l, tol) ? "t-on" : "t-within";
      return `<line class="${cls}" x1="${x}" x2="${x}" y1="6" y2="34" vector-effect="non-scaling-stroke"/>`;
    })
    .join("");
  const twice = LINES.filter((l) => l.kind === "twice").length;
  return `<div class="chart" aria-hidden="true">
<div class="chart-plot">
<svg class="chart-svg" viewBox="0 0 200 40" preserveAspectRatio="none">
<rect class="t-band" x="0" y="0" width="${tol}" height="40"/>
<line class="t-base" x1="0" x2="200" y1="39.5" y2="39.5" vector-effect="non-scaling-stroke"/>
${ticks}
<line class="t-tol" x1="${tol}" x2="${tol}" y1="0" y2="40" vector-effect="non-scaling-stroke"/>
</svg>
<div class="chart-axis"><span>0%</span><span>5%</span><span>10%</span><span>15%</span><span>20%</span></div>
</div>
<div class="chart-twice">
<svg class="chart-svg" viewBox="0 0 20 40" preserveAspectRatio="none">
<line class="t-base" x1="0" x2="20" y1="39.5" y2="39.5" vector-effect="non-scaling-stroke"/>
${twice ? `<line class="t-on" x1="10" x2="10" y1="6" y2="34" vector-effect="non-scaling-stroke"/>` : ""}
</svg>
<div class="chart-axis"><span>twice</span></div>
</div>
</div>`;
}

export function render(tol = REST) {
  const r = report(LINES, tol);
  const suppliers = r.suppliers
    .map((s) => {
      const head = s.count > 0 ? `Claim <span class="v-on">${euro(s.cents)}</span>` : "No claim";
      const rows = s.lines
        .map(
          (l) => `<li class="line${l.on ? " is-on" : ""}">
<span class="l-name">${l.item}</span>
<span class="l-why">${why(l)}</span>
<span class="l-off">${off(l)}</span>
<span class="l-verdict">${verdict(l, tol)}</span>
</li>`,
        )
        .join("\n");
      return `<li class="supplier">
<p class="s-head"><span class="s-name">${s.name}</span><span class="s-claim">${head}</span></p>
<ul class="lines">
${rows}
</ul>
</li>`;
    })
    .join("\n");
  return `<div class="sum">
<p class="sum-fig">${euro(r.cents)}</p>
<p class="sum-text">to claim at ${pct(tol)} tolerance: ${plural(r.count, "line", "lines")} in ${plural(r.emails, "claim email", "claim emails")}, one per supplier.</p>
</div>
${chart(tol)}
<ol class="suppliers" aria-label="Claims per supplier">
${suppliers}
</ol>`;
}

export { REST, MAX, pct };
