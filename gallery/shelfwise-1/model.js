// The model the hero reads: for every delivery day from 1 to 14, what Shelfwise reports for each
// product in the beta deli's export (data/stock.csv). The page computes nothing else.
//
// Per product, from the export:
//   out day      = ceil(stock today / average daily sales)  the day it is expected to run out
//   earliest day = ceil(stock today / high daily estimate)
//   latest day   = ceil(stock today / low daily estimate)
// For a delivery on day d: "Runs out" when the out day is d or sooner, "May run out" when only the
// earliest day is, "In stock" otherwise. Past day 14 (the forecast horizon) the page says "after day 14".
// With fewer than 7 days of history there is no estimate, as in the product.
//
// Works in the browser (window.ShelfwiseModel) and in Node (tools/prerender.mjs).
;(function (root) {
  var HORIZON = 14
  var MIN_HISTORY = 7

  // Copied from data/stock.csv. Rerun tools/prerender.mjs after changing it.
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

  var products = STOCK.map(function (r) {
    var p = { name: r[0], supplier: r[1], stock: r[2], avg: r[3], low: r[4], high: r[5], history: r[6] }
    p.estimate = p.history >= MIN_HISTORY && p.avg > 0 && p.low != null && p.high != null
    if (p.estimate) {
      p.out = Math.ceil(p.stock / p.avg)
      p.earliest = Math.ceil(p.stock / p.high)
      p.latest = p.low > 0 ? Math.ceil(p.stock / p.low) : Infinity
    }
    return p
  })

  // Suppliers in order of their most urgent product, products by out day; fixed for every setting,
  // so nothing jumps while the slider moves.
  var urgency = function (p) {
    return p.estimate ? p.out : 0.5
  }
  var suppliers = []
  products.forEach(function (p) {
    if (suppliers.indexOf(p.supplier) < 0) suppliers.push(p.supplier)
  })
  var groups = suppliers
    .map(function (s) {
      var items = products.filter(function (p) {
        return p.supplier === s
      })
      items.sort(function (a, b) {
        return urgency(a) - urgency(b)
      })
      return { supplier: s, items: items }
    })
    .sort(function (a, b) {
      var ua = Math.min.apply(null, a.items.filter((p) => p.estimate).map(urgency))
      var ub = Math.min.apply(null, b.items.filter((p) => p.estimate).map(urgency))
      return ua - ub
    })

  function day(n) {
    return n > HORIZON ? 'after day ' + HORIZON : 'day ' + n
  }

  function range(p) {
    if (p.earliest === p.latest) return ''
    if (p.earliest > HORIZON) return ''
    var hi = p.latest > HORIZON ? HORIZON + '+' : String(p.latest)
    return p.earliest + '–' + hi
  }

  // What one product shows for a delivery on day d.
  function rowAt(p, d) {
    if (!p.estimate) {
      return { state: 'none', verdict: 'Not enough history', figure: p.history + ' of ' + MIN_HISTORY + ' days', detail: '' }
    }
    var state = p.out <= d ? 'out' : p.earliest <= d ? 'may' : 'ok'
    var verdict = state === 'out' ? 'Runs out' : state === 'may' ? 'May run out' : 'In stock'
    return { state: state, verdict: verdict, figure: day(p.out), detail: range(p) }
  }

  function totalsAt(d) {
    var t = { out: 0, may: 0, ok: 0, none: 0 }
    products.forEach(function (p) {
      t[rowAt(p, d).state]++
    })
    return t
  }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]
    })
  }

  // The 15-cell track: days 1 to 14 and one cell for "later". SVG attributes only (no inline style).
  function track(p, d) {
    var x = function (n) {
      return Math.min(n, HORIZON + 1) - 0.5
    }
    var s = '<svg class="track" viewBox="0 0 15 8" preserveAspectRatio="none" aria-hidden="true" focusable="false">'
    s += '<rect class="track-base" x="0" y="3.5" width="15" height="1"/>'
    if (p.estimate) {
      var a = x(p.earliest) - 0.5
      var b = x(p.latest) + 0.5
      if (b > a + 1) s += '<rect class="track-range" x="' + a + '" y="2" width="' + (b - a) + '" height="4"/>'
      s += '<rect class="track-out" x="' + (x(p.out) - 0.2) + '" y="0.5" width="0.4" height="7"/>'
    }
    s += '<rect class="track-day" x="' + (d - 0.03) + '" y="0" width="0.06" height="8"/>'
    return s + '</svg>'
  }

  function listHTML(d) {
    var html = ''
    groups.forEach(function (g) {
      var due = g.items.filter(function (p) {
        var st = rowAt(p, d).state
        return st === 'out' || st === 'may'
      }).length
      html += '<li class="group"><p class="group-head"><span class="group-name">' + esc(g.supplier) + '</span>'
      html += '<span class="group-count">' + (due ? due + ' to reorder' : 'nothing to reorder') + '</span></p><ul class="rows">'
      g.items.forEach(function (p) {
        var r = rowAt(p, d)
        html += '<li class="row is-' + r.state + '">'
        html += '<span class="row-name">' + esc(p.name) + '</span>'
        html += '<span class="row-verdict">' + r.verdict + '</span>'
        html += '<span class="row-figure">' + esc(r.figure)
        if (r.detail) html += ' <span class="row-detail">' + esc(r.detail) + '</span>'
        html += '</span>' + track(p, d) + '</li>'
      })
      html += '</ul></li>'
    })
    return html
  }

  function totalHTML(d) {
    var t = totalsAt(d)
    var parts = []
    parts.push('<span class="total-out">' + t.out + ' run out</span>')
    parts.push('<span class="total-may">' + t.may + ' may run out</span>')
    parts.push(t.ok + ' in stock')
    if (t.none) parts.push(t.none + ' without estimate')
    return 'By day ' + d + ': ' + parts.join(', ') + '.'
  }

  root.ShelfwiseModel = {
    HORIZON: HORIZON,
    REST: 7,
    products: products,
    rowAt: rowAt,
    totalsAt: totalsAt,
    listHTML: listHTML,
    totalHTML: totalHTML,
  }
})(typeof window !== 'undefined' ? window : globalThis)
