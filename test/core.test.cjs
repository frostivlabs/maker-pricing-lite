const test = require('node:test');
const assert = require('node:assert/strict');
const MP = require('../src/core.cjs');

const candle = {
  name: 'Soy candle', materials: [{ name: 'Wax', qty: 8, unitCost: 0.25 }, { name: 'Jar', qty: 1, unitCost: 2 }],
  hours: 0.5, hourlyRate: 15, packaging: 1, shipCost: 5, shipCharged: 5, overheadPct: 0, batchSize: 1, batchSetup: 0
};

test('unitCost adds materials, labor, packaging', () => {
  const c = MP.unitCost(candle);
  assert.equal(c.materials, 4);
  assert.equal(c.labor, 7.5);
  assert.equal(c.total, 12.5);
});

test('overhead is a percent of base cost', () => {
  const c = MP.unitCost({ ...candle, overheadPct: 10 });
  assert.equal(MP.round2(c.total), 13.75);
});

test('batch setup is split across the batch', () => {
  const c = MP.unitCost({ ...candle, batchSetup: 20, batchSize: 10 });
  assert.equal(c.setup, 2);
  assert.equal(c.total, 14.5);
});

test('price for margin hits the target margin', () => {
  const ch = { name: 'T', pct: 10, fixed: 0.5 };
  const price = MP.priceForMargin(candle, ch, 30);
  const r = MP.profitAt(candle, ch, price);
  assert.ok(r.margin >= 0.3 - 1e-3, 'margin ' + r.margin);
  assert.ok(r.margin < 0.31, 'margin ' + r.margin);
});

test('cash channel has no fees', () => {
  const r = MP.profitAt(candle, MP.CHANNELS.cash, 20);
  assert.equal(r.fees, 0);
  assert.equal(r.profit, 20 + 5 - 12.5 - 5);
});

test('impossible margin returns null', () => {
  assert.equal(MP.priceForMargin(candle, { pct: 60, fixed: 0 }, 50), null);
});

test('priceForHourly reaches the wage', () => {
  const ch = MP.CHANNELS.etsy;
  const price = MP.priceForHourly(candle, ch, 25);
  const r = MP.profitAt(candle, ch, price);
  assert.ok(r.hourly >= 25 - 0.05, 'hourly ' + r.hourly);
});

test('hourly is null with zero hours', () => {
  assert.equal(MP.profitAt({ ...candle, hours: 0 }, MP.CHANNELS.cash, 20).hourly, null);
  assert.equal(MP.priceForHourly({ ...candle, hours: 0 }, MP.CHANNELS.cash, 25), null);
});

test('charm pricing rounds up to the ending', () => {
  assert.equal(MP.charm(18.43, 0.99), 18.99);
  assert.equal(MP.charm(18.99, 0.99), 18.99);
  assert.equal(MP.charm(19.2, 0.99), 19.99);
  assert.equal(MP.charm(18.2, 0), 19);
});

test('CSV export quotes commas', () => {
  const csv = MP.toCSV([{ ...candle, name: 'Candle, large' }], { cash: MP.CHANNELS.cash }, 30);
  assert.match(csv, /"Candle, large"/);
  assert.equal(csv.split('\n')[0], 'Product,Unit cost,Cash / direct price');
});

test('CSV import parses materials and quotes', () => {
  const text = 'name,hours,hourlyRate,materials\n"Mug, big",1,12,Clay:1:3;Glaze:0.5:2\n';
  const [p] = MP.productsFromCSV(text);
  assert.equal(p.name, 'Mug, big');
  assert.equal(MP.unitCost(p).materials, 4);
  assert.equal(p.materials.length, 2);
});
