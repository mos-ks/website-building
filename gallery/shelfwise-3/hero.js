// The words and marks of the hero panel, from the model. The same functions write the finished
// state into index.html (tools/render-hero.js) and redraw the panel in the browser, so the page
// without script and the page with it say the same thing.
;(function (root) {
  var M = typeof module === 'object' && module.exports ? require('./model.js') : root.ShelfwiseModel
  var H = M.HORIZON
  var SCALE = 10 // SVG units per day: the bar runs from day 0 to day 14 across 140 units.

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]
    })
  }
  function one(n) {
    return n.toFixed(1)
  }

  function verdictText(row, d) {
    var v = M.verdict(row, d)
    if (v === 'out') return 'Out on day ' + row.day
    if (v === 'may') return 'May run out'
    if (v === 'lasts') return 'In stock'
    return 'Not enough history'
  }

  function meta(row) {
    if (!row.known) return row.stock + ' in stock · ' + row.history + ' days of sales'
    var range
    if (row.earliest > H) range = 'lasts past day ' + H
    else if (row.latest > H) range = 'out day ' + row.earliest + ' or later'
    else if (row.earliest === row.latest) range = 'out day ' + row.earliest
    else range = 'out day ' + row.earliest + '–' + row.latest
    return row.stock + ' in stock · ' + range
  }

  // One product's bar: the amber band from earliest to latest day, an ink tick at the day at
  // average sales, and the delivery line. Past day 14 the band stops at the edge, open.
  function bar(row, d) {
    var parts = []
    parts.push('<line class="bar-axis" x1="0" x2="140" y1="9" y2="9" vector-effect="non-scaling-stroke"/>')
    if (row.known) {
      var a = Math.min(row.earliest, H) * SCALE
      var b = Math.min(row.latest, H) * SCALE
      parts.push('<rect class="bar-range' + (row.latest > H ? ' is-open' : '') + '" x="' + a + '" y="6" width="' + Math.max(b - a, 1.2) + '" height="6"/>')
      if (row.day <= H) {
        var x = row.day * SCALE
        parts.push('<line class="bar-tick" x1="' + x + '" x2="' + x + '" y1="2" y2="16" vector-effect="non-scaling-stroke"/>')
      }
    }
    var dx = d * SCALE
    parts.push('<line class="bar-delivery" data-delivery x1="' + dx + '" x2="' + dx + '" y1="0" y2="18" vector-effect="non-scaling-stroke"/>')
    return '<svg class="bar" viewBox="0 0 140 18" preserveAspectRatio="none" aria-hidden="true" focusable="false">' + parts.join('') + '</svg>'
  }

  function rowHtml(row, d) {
    var v = M.verdict(row, d)
    return (
      '<li class="row" data-row="' + row.id + '">' +
      '<span class="row-name">' + esc(row.name) + '</span>' +
      '<span class="verdict is-' + v + '" data-verdict>' + verdictText(row, d) + '</span>' +
      bar(row, d) +
      '<span class="row-meta">' + esc(meta(row)) + '</span>' +
      '</li>'
    )
  }

  function rowsHtml(d) {
    return M.rows.map(function (r) {
      return rowHtml(r, d)
    }).join('')
  }

  function plural(n, one, many) {
    return n + ' ' + (n === 1 ? one : many)
  }

  function summary(d) {
    var c = M.counts(d)
    if (!c.out && !c.may) return 'nothing runs out'
    return plural(c.out, 'product runs', 'products run') + ' out, ' + c.may + ' may run out'
  }

  function deliveryText(d) {
    if (d === 0) return 'Delivery today'
    return 'Delivery on day ' + d
  }

  function reorderHtml(d) {
    var groups = M.reorder(d)
    var unknown = M.rows.filter(function (r) {
      return !r.known
    })
    var n = groups.reduce(function (s, g) {
      return s + g.items.length
    }, 0)
    var head =
      '<p class="reorder-title"><span class="strong">Reorder list for ' + (d === 0 ? 'today' : 'day ' + d) + '</span>' +
      '<span class="muted"> · ' + plural(n, 'product', 'products') + (n ? ', ' + plural(groups.length, 'supplier', 'suppliers') : '') + '</span></p>'
    var body
    if (!groups.length) {
      body = '<p class="reorder-empty">No product runs out ' + (d === 0 ? 'today' : 'by day ' + d) + '.</p>'
    } else {
      body =
        '<ul class="reorder-groups">' +
        groups.map(function (g) {
          return (
            '<li class="reorder-group"><p class="reorder-supplier">' + esc(g.supplier) + '</p><ul>' +
            g.items.map(function (it) {
              return '<li><span>' + esc(it.row.name) + '</span><span class="verdict is-' + it.verdict + '">' +
                (it.verdict === 'out' ? 'out on day ' + it.row.day : 'may run out') + '</span></li>'
            }).join('') +
            '</ul></li>'
          )
        }).join('') +
        '</ul>'
    }
    var foot = unknown.length
      ? '<p class="reorder-note">Not on the list: ' + unknown.map(function (r) { return esc(r.name) }).join(', ') + ', not enough history.</p>'
      : ''
    return head + body + foot
  }

  var hero = {
    rowsHtml: rowsHtml,
    reorderHtml: reorderHtml,
    verdictText: verdictText,
    summary: summary,
    deliveryText: deliveryText,
    SCALE: SCALE,
  }
  if (typeof module === 'object' && module.exports) module.exports = hero
  else root.ShelfwiseHero = hero
})(this)
