/* Frostiv Maker Pricing core. Pure functions, no dependencies. */
(function (root) {
  'use strict';

  // Default fee profiles. These are approximate starting points: edit them to match your own account.
  var CHANNELS = {
    etsy:    { name: 'Etsy',             pct: 9.5,  fixed: 0.45, note: '6.5% transaction + ~3% payment, $0.20 listing + $0.25 payment' },
    shopify: { name: 'Shopify',          pct: 2.9,  fixed: 0.30, note: 'Card processing on a basic plan; monthly plan not included' },
    amazon:  { name: 'Amazon Handmade',  pct: 15,   fixed: 0,    note: 'Referral fee; monthly plan not included' },
    fair:    { name: 'Craft fair (card)',pct: 2.6,  fixed: 0.10, note: 'Card reader fee; add booth cost per item in overhead' },
    cash:    { name: 'Cash / direct',    pct: 0,    fixed: 0,    note: 'No fees' }
  };

  function num(v) { v = Number(v); return isFinite(v) ? v : 0; }
  function round2(v) { return Math.round(v * 100) / 100; }

  function materialsCost(p) {
    return (p.materials || []).reduce(function (s, m) { return s + num(m.qty) * num(m.unitCost); }, 0);
  }

  // Cost to make one unit, before marketplace fees and shipping.
  function unitCost(p) {
    var size = Math.max(1, Math.floor(num(p.batchSize) || 1));
    var materials = materialsCost(p);
    var labor = num(p.hours) * num(p.hourlyRate);
    var packaging = num(p.packaging);
    var setup = num(p.batchSetup) / size;
    var base = materials + labor + packaging + setup;
    var overhead = base * (num(p.overheadPct) / 100);
    return { materials: materials, labor: labor, packaging: packaging, setup: setup, overhead: overhead, total: base + overhead };
  }

  // Fees on a sale where the buyer pays `price` for the item plus `shipCharged` for shipping.
  function fees(ch, price, shipCharged) {
    var revenue = num(price) + num(shipCharged);
    return revenue * (num(ch.pct) / 100) + num(ch.fixed);
  }

  // Profit for one sale at a given item price. Profit is after paying yourself the labor wage.
  function profitAt(p, ch, price) {
    var c = unitCost(p);
    var revenue = num(price) + num(p.shipCharged);
    var f = fees(ch, price, p.shipCharged);
    var profit = revenue - f - c.total - num(p.shipCost);
    var hours = num(p.hours);
    return {
      price: round2(price),
      revenue: round2(revenue),
      fees: round2(f),
      cost: round2(c.total),
      shipping: round2(num(p.shipCost)),
      profit: round2(profit),
      margin: revenue > 0 ? profit / revenue : 0,
      // Profit plus the wage you paid yourself, per hour of work.
      hourly: hours > 0 ? round2((profit + c.labor) / hours) : null
    };
  }

  // Item price that reaches a target margin (profit / total revenue). Returns null if impossible.
  function priceForMargin(p, ch, margin) {
    var m = num(margin) / 100;
    var denom = 1 - num(ch.pct) / 100 - m;
    if (denom <= 0) return null;
    var c = unitCost(p);
    var revenue = (num(ch.fixed) + c.total + num(p.shipCost)) / denom;
    var price = revenue - num(p.shipCharged);
    return price < 0 ? 0 : Math.ceil(price * 100) / 100;
  }

  // Item price so that (profit + wage) / hour reaches `wage`.
  function priceForHourly(p, ch, wage) {
    var hours = num(p.hours);
    if (hours <= 0) return null;
    var c = unitCost(p);
    var targetProfit = num(wage) * hours - c.labor;
    var denom = 1 - num(ch.pct) / 100;
    if (denom <= 0) return null;
    var revenue = (targetProfit + num(ch.fixed) + c.total + num(p.shipCost)) / denom;
    var price = revenue - num(p.shipCharged);
    return price < 0 ? 0 : Math.ceil(price * 100) / 100;
  }

  // Round a price up to a friendly ending, e.g. 18.43 -> 18.99 (ending .99) or 19 (ending 0).
  function charm(price, ending) {
    if (price == null) return null;
    var e = ending == null ? 0.99 : ending;
    var base = Math.floor(price);
    var candidate = base + e;
    if (candidate < price) candidate = base + 1 + e;
    if (e === 0 && candidate < price) candidate = Math.ceil(price);
    return round2(candidate);
  }

  function csvEscape(v) {
    var s = String(v == null ? '' : v);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function toCSV(products, channels, margin) {
    var keys = Object.keys(channels);
    var head = ['Product', 'Unit cost'].concat(keys.map(function (k) { return channels[k].name + ' price'; }));
    var rows = [head.map(csvEscape).join(',')];
    products.forEach(function (p) {
      var row = [p.name || '', round2(unitCost(p).total)];
      keys.forEach(function (k) {
        var pr = priceForMargin(p, channels[k], margin);
        row.push(pr == null ? '' : pr);
      });
      rows.push(row.map(csvEscape).join(','));
    });
    return rows.join('\n') + '\n';
  }

  function parseCSV(text) {
    var rows = [], row = [], cur = '', q = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (q) {
        if (ch === '"' && text[i + 1] === '"') { cur += '"'; i++; }
        else if (ch === '"') q = false;
        else cur += ch;
      } else if (ch === '"') q = true;
      else if (ch === ',') { row.push(cur); cur = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && text[i + 1] === '\n') i++;
        row.push(cur); cur = ''; rows.push(row); row = [];
      } else cur += ch;
    }
    if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (c) { return c !== ''; }); });
  }

  // Import products from CSV with header: name,hours,hourlyRate,packaging,shipCost,shipCharged,overheadPct,batchSize,batchSetup,materials
  // `materials` is semicolon separated "label:qty:unitCost" items.
  function productsFromCSV(text) {
    var rows = parseCSV(text);
    if (!rows.length) return [];
    var head = rows[0].map(function (h) { return h.trim(); });
    return rows.slice(1).map(function (r) {
      var o = {};
      head.forEach(function (h, i) { o[h] = r[i] == null ? '' : r[i]; });
      var materials = String(o.materials || '').split(';').map(function (s) { return s.trim(); }).filter(Boolean).map(function (s) {
        var a = s.split(':');
        return { name: a[0] || 'Material', qty: num(a[1] || 1), unitCost: num(a[2]) };
      });
      return {
        name: o.name || 'Imported product', hours: num(o.hours), hourlyRate: num(o.hourlyRate),
        packaging: num(o.packaging), shipCost: num(o.shipCost), shipCharged: num(o.shipCharged),
        overheadPct: num(o.overheadPct), batchSize: num(o.batchSize) || 1, batchSetup: num(o.batchSetup),
        materials: materials
      };
    });
  }

  var api = {
    CHANNELS: CHANNELS, unitCost: unitCost, fees: fees, profitAt: profitAt, priceForMargin: priceForMargin,
    priceForHourly: priceForHourly, charm: charm, toCSV: toCSV, parseCSV: parseCSV, productsFromCSV: productsFromCSV, round2: round2
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MP = api;
})(typeof window !== 'undefined' ? window : this);
