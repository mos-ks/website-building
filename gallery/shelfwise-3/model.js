// The figures the hero shows, from the deli's real stock export (data/stock.csv, anonymised).
// Every figure the page prints comes from here. Shelfwise counts a product as out of stock by
// day N when its stock today, sold at the estimated daily rate, is gone by the end of day N:
// stock / daily sales, rounded up to a whole day. The low and high daily estimates give the
// range. With fewer than 7 days of history there is no estimate. The forecast ends at day 14.
;(function (root) {
  var HORIZON = 14
  var MIN_HISTORY = 7
  var REST_DAY = 7

  // product, supplier, stock_today, avg_daily_sales, low_daily, high_daily, days_history
  var STOCK = [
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

  // The day a product's stock is gone at a given daily rate, as a whole day from today.
  function dayGone(stock, perDay) {
    return Math.ceil(Math.round((stock / perDay) * 1e6) / 1e6)
  }

  var rows = STOCK.map(function (r, i) {
    var known = r[6] >= MIN_HISTORY && r[4] != null && r[5] != null
    return {
      id: 'p' + i,
      name: r[0],
      supplier: r[1],
      stock: r[2],
      avg: r[3],
      low: r[4],
      high: r[5],
      history: r[6],
      known: known,
      // At the average rate, at the high rate (earliest), at the low rate (latest).
      day: known ? dayGone(r[2], r[3]) : null,
      earliest: known ? dayGone(r[2], r[5]) : null,
      latest: known ? dayGone(r[2], r[4]) : null,
    }
  })

  // Soonest first; products without an estimate last. The order never changes with the slider.
  rows.sort(function (a, b) {
    if (a.known !== b.known) return a.known ? -1 : 1
    if (!a.known) return 0
    return a.day - b.day || a.earliest - b.earliest || a.latest - b.latest
  })

  // What Shelfwise says about a product for a delivery on day d.
  function verdict(row, d) {
    if (!row.known) return 'unknown'
    if (row.day <= d) return 'out'
    if (row.earliest <= d) return 'may'
    return 'lasts'
  }

  // The reorder list for a delivery on day d: products out or possibly out by then, by supplier.
  function reorder(d) {
    var groups = {}
    rows.forEach(function (row) {
      var v = verdict(row, d)
      if (v !== 'out' && v !== 'may') return
      ;(groups[row.supplier] = groups[row.supplier] || []).push({ row: row, verdict: v })
    })
    return Object.keys(groups)
      .sort()
      .map(function (s) {
        return { supplier: s, items: groups[s] }
      })
  }

  function counts(d) {
    var c = { out: 0, may: 0, lasts: 0, unknown: 0 }
    rows.forEach(function (row) {
      c[verdict(row, d)]++
    })
    return c
  }

  var model = {
    HORIZON: HORIZON,
    MIN_HISTORY: MIN_HISTORY,
    REST_DAY: REST_DAY,
    rows: rows,
    verdict: verdict,
    reorder: reorder,
    counts: counts,
  }
  if (typeof module === 'object' && module.exports) module.exports = model
  else root.ShelfwiseModel = model
})(this)
