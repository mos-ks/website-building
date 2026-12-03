// The hero's model: for every day of the slider, what Shelfwise reports for each product.
// Data: data/stock.csv, an anonymised export from a deli in the beta (copied here unchanged).
// Rules from product.md: estimates need 7 days of history; forecasts reach 14 days ahead;
// the range comes from the low and high daily sales estimate.
;(function (root) {
  var STOCK = [
    // product, supplier, stock_today, avg_daily_sales, low_daily, high_daily, days_history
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
  var HORIZON = 14
  var MIN_HISTORY = 7
  var REST_DAY = 7

  // The day, counted from today, by whose end the stock reaches zero at a given rate of sales.
  function outDay(stock, perDay) {
    return Math.ceil(stock / perDay - 1e-9)
  }

  var products = STOCK.map(function (r, i) {
    var p = { id: 'p' + i, name: r[0], supplier: r[1], stock: r[2], avg: r[3], low: r[4], high: r[5], history: r[6] }
    if (p.history < MIN_HISTORY || p.low == null || p.high == null) {
      p.forecast = null
    } else {
      p.forecast = {
        day: outDay(p.stock, p.avg), // likeliest
        earliest: outDay(p.stock, p.high), // on a busy run
        latest: outDay(p.stock, p.low), // on a quiet run
      }
    }
    return p
  })

  // Suppliers in the order the export names them; inside each, the soonest out first, no estimate last.
  var suppliers = []
  products.forEach(function (p) {
    if (suppliers.indexOf(p.supplier) < 0) suppliers.push(p.supplier)
  })
  var groups = suppliers.map(function (s) {
    return {
      supplier: s,
      products: products
        .filter(function (p) {
          return p.supplier === s
        })
        .sort(function (a, b) {
          var da = a.forecast ? a.forecast.day : 1e9
          var db = b.forecast ? b.forecast.day : 1e9
          return da - db
        }),
    }
  })

  // What a product shows for a delivery on day d: out by then, may be out, in stock, or no estimate.
  function verdict(p, d) {
    if (!p.forecast) return 'none'
    if (p.forecast.day <= d) return 'out'
    if (p.forecast.earliest <= d) return 'maybe'
    return 'ok'
  }

  function summary(d) {
    var out = 0
    var maybe = 0
    var none = 0
    var from = {}
    products.forEach(function (p) {
      var v = verdict(p, d)
      if (v === 'out') out++
      if (v === 'maybe') maybe++
      if (v === 'none') none++
      if (v === 'out' || v === 'maybe') from[p.supplier] = 1
    })
    return { out: out, maybe: maybe, none: none, listed: out + maybe, suppliers: Object.keys(from).length }
  }

  // The panel's words, shared by the page script and the generator of the static HTML,
  // so the page reads the same with and without script.
  var words = {
    verdict: { out: 'Out', maybe: 'May run out', ok: 'In stock', none: '' },
    day: function (p) {
      if (!p.forecast) return 'Not enough history: ' + p.history + ' days of sales'
      return p.forecast.day > HORIZON ? 'after ' + HORIZON : 'day ' + p.forecast.day
    },
    from: function (p) {
      if (!p.forecast || p.forecast.earliest >= p.forecast.day) return ''
      return 'from ' + p.forecast.earliest
    },
    group: function (n) {
      return n === 0 ? 'none on the list' : n + ' on the list'
    },
    total: function (d) {
      var s = summary(d)
      if (s.listed === 0) return 'Nothing runs out by day ' + d + '.'
      return (
        'On the list for day ' + d + ': ' + s.listed + (s.listed === 1 ? ' product' : ' products') +
        ' from ' + s.suppliers + (s.suppliers === 1 ? ' supplier' : ' suppliers') +
        (s.maybe ? ', ' + s.maybe + ' of them may last.' : '.')
      )
    },
    value: function (d) {
      return 'Delivery on day ' + d
    },
    short: function (d) {
      return 'day ' + d
    },
  }

  function listedIn(group, d) {
    return group.products.filter(function (p) {
      var v = verdict(p, d)
      return v === 'out' || v === 'maybe'
    }).length
  }

  var model = {
    words: words,
    listedIn: listedIn,
    HORIZON: HORIZON,
    MIN_HISTORY: MIN_HISTORY,
    REST_DAY: REST_DAY,
    products: products,
    groups: groups,
    verdict: verdict,
    summary: summary,
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = model
  else root.Shelfwise = model
})(this)
