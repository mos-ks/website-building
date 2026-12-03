// The hero's model: one real week from a bistro in early access (data/week.csv, copied verbatim
// below; tests/check-site.mjs fails if the two differ), checked the way product.md describes.
//
// - Short delivery: more invoiced than the signed delivery note shows.
// - Price above agreed: invoiced unit price above the agreed one.
// - Charged twice: an item repeated on the same invoice whose delivery note shows it once.
// - No agreed price: the line is not judged.
//
// A tolerance from 0 to 5 percent decides which differences count: at or below it they are treated
// as rounding or weight and are not flagged. All arithmetic is in integers (cents, tenths of a unit,
// tenths of a percent), so a line that is exactly 5.0% off is "at or below 5.0%", not a float accident.
// No DOM here: the same module runs in the browser and in the test.

export const WEEK_CSV = `supplier,item,unit,delivered_qty,invoiced_qty,agreed_price_eur,invoiced_price_eur,invoice_no
Riverside Produce,Shallots,kg,10,10,3.20,3.20,RP-4471
Riverside Produce,Lemons,each,40,48,0.35,0.35,RP-4471
Riverside Produce,Flat parsley,bunch,12,12,0.90,0.95,RP-4471
Riverside Produce,Heritage tomatoes,kg,6,6,,6.80,RP-4471
Hollin Dairy,Double cream 1L,litre,8,8,4.10,4.10,HD-0912
Hollin Dairy,Unsalted butter,kg,5,5,9.40,9.58,HD-0912
Hollin Dairy,Eggs tray of 30,tray,4,4,8.20,8.20,HD-0912
Hollin Dairy,Eggs tray of 30,tray,0,4,8.20,8.20,HD-0912
Baxter Meats,Chicken thighs,kg,12,12.6,7.90,7.90,BM-2203
Baxter Meats,Beef shin,kg,8,8,11.50,12.40,BM-2203
Baxter Meats,Pork belly,kg,6,6.1,9.80,9.80,BM-2203
Coastline Fish,Hake fillet,kg,4,4,18.50,18.50,CF-1180
Coastline Fish,Mussels,kg,10,10,4.60,5.20,CF-1180
Northgate Wholesale,Olive oil 5L,tin,2,2,38.00,38.00,NW-7731
Northgate Wholesale,Flour T55 25kg,sack,3,3,21.00,21.50,NW-7731
`;

/** The tolerance the page rests at, in tenths of a percent (2.0%). */
export const REST = 20;
/** The control's range, in tenths of a percent: 0 to 5.0%. */
export const MAX = 50;

/** "12.6" with 1 place -> 126; "0.35" with 2 places -> 35. Exact, no floats. */
function fixed(text, places) {
  const [whole, frac = ""] = text.split(".");
  return Number(whole) * 10 ** places + Number((frac + "0".repeat(places)).slice(0, places));
}

function parse(csv) {
  const [, ...rows] = csv.trim().split("\n");
  return rows.map((row) => {
    const [supplier, item, unit, delivered, invoiced, agreed, price, invoice] = row.split(",");
    return {
      supplier,
      item,
      unit,
      invoice,
      delivered: fixed(delivered, 1), // tenths of a unit
      invoiced: fixed(invoiced, 1),
      agreed: agreed === "" ? null : fixed(agreed, 2), // cents
      price: fixed(price, 2),
    };
  });
}

/**
 * Every line of the week with what the product says about it.
 * kind: "ok" | "short" | "price" | "twice" | "unpriced"
 * For short and price: off = num/den, the share it is off by; cents = what it costs too much.
 */
export function check(csv = WEEK_CSV) {
  const seen = new Set();
  return parse(csv).map((line) => {
    const key = `${line.invoice}|${line.item}`;
    const repeat = seen.has(key);
    seen.add(key);
    if (repeat && line.delivered === 0) {
      return { ...line, kind: "twice", cents: Math.round((line.invoiced * line.price) / 10) };
    }
    if (line.agreed === null) return { ...line, kind: "unpriced" };
    if (line.invoiced > line.delivered) {
      const extra = line.invoiced - line.delivered;
      return { ...line, kind: "short", num: extra, den: line.delivered, cents: Math.round((extra * line.price) / 10) };
    }
    if (line.price > line.agreed) {
      const diff = line.price - line.agreed;
      return { ...line, kind: "price", num: diff, den: line.agreed, cents: Math.round((diff * line.delivered) / 10) };
    }
    return { ...line, kind: "ok" };
  });
}

/** True when the line is off by more than the tolerance (tenths of a percent). Charged twice always is. */
export function flagged(line, tol) {
  if (line.kind === "twice") return true;
  if (line.kind !== "short" && line.kind !== "price") return false;
  return line.num * 1000 > tol * line.den;
}

/** How far off, in tenths of a percent, as a float for drawing. */
export const offTenths = (line) => (line.num * 1000) / line.den;

/** What the product reports at one tolerance: claims per supplier, in the order they appear. */
export function report(lines, tol) {
  const suppliers = [];
  for (const line of lines) {
    let s = suppliers.find((x) => x.name === line.supplier);
    if (!s) suppliers.push((s = { name: line.supplier, lines: [], cents: 0, count: 0 }));
    if (line.kind === "ok") continue;
    const on = flagged(line, tol);
    s.lines.push({ ...line, on });
    if (on) {
      s.cents += line.cents;
      s.count += 1;
    }
  }
  const cents = suppliers.reduce((a, s) => a + s.cents, 0);
  const count = suppliers.reduce((a, s) => a + s.count, 0);
  const emails = suppliers.filter((s) => s.count > 0).length;
  return { suppliers, cents, count, emails, checked: lines.length };
}

// Formatting, by hand so the browser and the test print the same characters.
export const euro = (cents) => `€${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, "0")}`;
export const pct = (tenths) => `${(Math.round(tenths) / 10).toFixed(1)}%`;
export const qty = (tenths) => (tenths % 10 === 0 ? String(tenths / 10) : (tenths / 10).toFixed(1));
