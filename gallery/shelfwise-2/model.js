// The reorder list the hero shows. Every figure comes from data/stock.csv, a real anonymised export
// from a deli in the beta. The page computes nothing else.
//
// For a delivery in D days (1 to 14, the product's horizon), a product with at least 7 days of history:
//   runs out      if stock / average daily sales <= D  (sold out on or before day D at average sales)
//   may run out   if stock / high daily estimate <= D  (sold out by day D only if sales run high)
//   enough        otherwise
// With fewer than 7 days of history there is no estimate ("Not enough history").
// Run-out days are whole days counted from today: day n is the n-th day ahead.
//
// Plain script, no modules: the page loads it before app.js; tools/prerender-rows.mjs reads it too.
var Shelfwise = (function () {
  var HORIZON = 14
  var MIN_HISTORY = 7
  var REST = 7

  // product, supplier, stock_today, avg_daily_sales, low_daily, high_daily, days_history
  var CSV = [
    ['Sourdough loaf', 'Hart Bakery', 18, 9.0, 7.5, 10.5, 28],
    ['Oat milk 1L', 'Northgate Wholesale', 24, 3.2, 2.6, 3.8, 28],
    ['Free-range eggs 6', 'Ashby Farm', 30, 4.1, 3.5, 4.8, 28],
    ['Aged cheddar 200g', 'Ashby Farm', 14, 1.6, 1.1, 2.2, 28],
    ['Olive oil 500ml', 'Northgate Wholesale', 11, 0.7, 0.4, 1.0, 28],
    ['Espresso beans 250g', 'Lantern Roasters', 9, 1.3, 0.9, 1.8, 28],
    ['Butter 250g', 'Ashby Farm', 16, 2.4, 2.0, 2.9, 28],
    ['Hummus 200g', 'Northgate Wholesale', 12, 2.9, 1.8, 4.1, 21],
    ['Chilli jam', 'Hart Bakery', 7, 0.3, 0.1, 0.6, 28],
    ['Smoked salmon 100g', 'Coastline Fish', 8, 1.9, 0.8, 3.1, 14],
    ['Kombucha ginger', 'Northgate Wholesale', 20, 1.1, 0.7, 1.6, 28],
    ['Seasonal pie', 'Hart Bakery', 6, 2.0, null, null, 4],
  ]

  // Rounded to 1e-9 first, so 18 / 9.0 is day 2 and not day 3 through float noise.
  function dayOf(x) {
    return Math.ceil(Math.round(x * 1e9) / 1e9)
  }

  var products = CSV.map(function (r) {
    var p = { name: r[0], supplier: r[1], stock: r[2], avg: r[3], low: r[4], high: r[5], history: r[6] }
    p.known = p.history >= MIN_HISTORY && p.low != null && p.high != null && p.avg > 0
    if (p.known) {
      // Continuous days, for the bar; whole days, for the words.
      p.at = { early: p.stock / p.high, mid: p.stock / p.avg, late: p.low > 0 ? p.stock / p.low : Infinity }
      p.day = { early: dayOf(p.at.early), mid: dayOf(p.at.mid), late: dayOf(p.at.late) }
    }
    return p
  })

  // Suppliers in the order they first appear in the export; within one, soonest run-out first.
  var suppliers = []
  products.forEach(function (p) {
    if (suppliers.indexOf(p.supplier) < 0) suppliers.push(p.supplier)
  })
  var groups = suppliers.map(function (s) {
    return {
      supplier: s,
      products: products
        .filter(function (p) { return p.supplier === s })
        .sort(function (a, b) {
          return (a.known ? a.at.mid : Infinity) - (b.known ? b.at.mid : Infinity)
        }),
    }
  })

  function verdictAt(p, d) {
    if (!p.known) return 'none'
    if (p.day.mid <= d) return 'out'
    if (p.day.early <= d) return 'may'
    return 'enough'
  }

  var WORDS = {
    out: function (p) { return 'Runs out day ' + p.day.mid },
    may: function () { return 'May run out' },
    enough: function () { return 'Enough' },
    none: function () { return 'Not enough history' },
  }

  function verdictText(p, d) {
    return WORDS[verdictAt(p, d)](p)
  }

  // "2–3", "12–14+" past the horizon, "–" with no estimate.
  function rangeText(p) {
    if (!p.known) return '–'
    var a = p.day.early > HORIZON ? HORIZON + '+' : String(p.day.early)
    var b = p.day.late > HORIZON ? HORIZON + '+' : String(p.day.late)
    return a === b ? a : a + '–' + b
  }

  function rangeSpoken(p) {
    if (!p.known) return 'no estimate, ' + p.history + ' days of sales history'
    var late = p.day.late > HORIZON ? 'beyond the 14-day forecast' : 'day ' + p.day.late
    return 'between day ' + p.day.early + ' and ' + late
  }

  function countsAt(list, d) {
    var c = { out: 0, may: 0, enough: 0, none: 0 }
    list.forEach(function (p) { c[verdictAt(p, d)]++ })
    return c
  }

  function supplierText(list, d) {
    var c = countsAt(list, d)
    var parts = []
    if (c.out) parts.push(c.out + ' run' + (c.out === 1 ? 's' : '') + ' out')
    if (c.may) parts.push(c.may + ' may run out')
    return parts.length ? parts.join(', ') : 'Nothing runs out'
  }

  function summaryText(d) {
    var c = countsAt(products, d)
    return c.out + ' of ' + products.length + ' products run out, ' + c.may + ' may run out'
  }

  function deliveryText(d) {
    return 'Delivery in ' + d + (d === 1 ? ' day' : ' days')
  }

  // Bar geometry on a 0 to 140 scale: 10 units a day, the horizon at 140.
  var UNIT = 10
  function bar(p) {
    if (!p.known || p.at.early > HORIZON) return null
    var x1 = p.at.early * UNIT
    var x2 = Math.min(p.at.late, HORIZON) * UNIT
    return {
      x: x1,
      width: Math.max(x2 - x1, 1),
      tick: p.at.mid <= HORIZON ? p.at.mid * UNIT : null,
    }
  }

  return {
    HORIZON: HORIZON,
    REST: REST,
    UNIT: UNIT,
    products: products,
    groups: groups,
    verdictAt: verdictAt,
    verdictText: verdictText,
    rangeText: rangeText,
    rangeSpoken: rangeSpoken,
    supplierText: supplierText,
    summaryText: summaryText,
    deliveryText: deliveryText,
    bar: bar,
  }
})()

if (typeof module !== 'undefined') module.exports = Shelfwise
