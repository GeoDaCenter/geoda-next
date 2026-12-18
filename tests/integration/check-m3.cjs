// Refuse advancement on missing evidence, partial records or any silent drift.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const folder = process.argv[2];
const bytes = (name) => fs.readFileSync(path.join(folder, name));
const read = (name) => JSON.parse(bytes(name));
const sha = (data) => createHash('sha256').update(data).digest('hex');
const verified = read('verified.json');
assert.equal(verified.passed, true);
assert.equal(verified.checkpoints.length, 24);
const native = read('multilayer.json'),
  web = read('browser-m3.json');
const expected = read('desktop.json');
const screenshot = read('layers.json');
assert.equal(Object.keys(screenshot.pixels).length, 12);
assert.match(screenshot.controls.snapshotSha256, /^[a-f0-9]{64}$/);
assert.equal(screenshot.controls.csvTable, true);
assert.equal(screenshot.controls.selected, 'A');
const labels = ['restored scatter', 'map Paris', 'scatter', 'histogram', 'table'];
assert.deepEqual(Object.keys(native), labels);
assert.deepEqual(Object.keys(web.records), [...labels, 'new axes']);
const counts = {};
for (const label of Object.keys(web.records)) {
  const record = web.records[label];
  if (label !== 'new axes') assert.deepEqual(record, native[label], label);
  const base = expected[{ 'restored scatter': 'scatter', table: 'shp table' }[label] || label];
  // Epoch and undo history intentionally reset on open.
  for (const item of ['keys', 'bins', 'total', 'colors', 'theme', 'legend', 'statistics'])
    assert.deepEqual(record[item], base[item], label + ' ' + item);
  counts[label] = record.keys.length;
}
assert(web.worker.dedicated && web.worker.wasm && web.worker.restarts === 1);
assert(Number.isFinite(web.projectionDelta) && web.projectionDelta < 1e-10);
const a = read('desktop.gdan'),
  b = read('web.gdan');
assert.equal(a.format, 'GeoDa Next');
assert.equal(a.version, 1);
assert.equal(a.active, 1);
assert.equal(b.active, 1);
assert.equal(a.layers.length, 2);
assert.equal(b.layers.length, 2);
assert.deepEqual(a.camera, [0.44, 0.46, 1.5]);
assert.deepEqual(b.camera, [0.55, 0.48, 1.25]);
assert(a.background && b.background === false);
assert.equal(a.layers[0].opacity, 0.625);
assert.equal(b.layers[0].opacity, 0.75);
assert.deepEqual(a.layers[0].selected, ['75']);
assert.deepEqual(b.layers[0].selected, ['01']);
assert.deepEqual(a.layers[1].selected.slice().sort(), expected.scatter.keys);
assert.deepEqual(b.layers[1].selected.slice().sort(), expected['new axes'].keys);
for (const j of [0, 1]) {
  assert.deepEqual(a.layers[j].dataset, b.layers[j].dataset);
  assert.equal(a.layers[j].crc32, b.layers[j].crc32);
}
assert(bytes('web.gdan').equals(bytes('returned.gdan')));
const demo = read('Guerry.gdan');
assert(demo.background && demo.active === 0 && demo.layers[1].visible);
assert.deepEqual(demo.layers, [b.layers[1], b.layers[0]]);
const returned = read('returned.json');
for (const key of ['bins', 'statistics']) assert.deepEqual(returned[key], expected['new axes'][key]);
const csv = a.layers[0].dataset,
  polygons = a.layers[1].dataset;
assert.equal(csv.epsg, 3857);
assert.equal(polygons.epsg, 4326);
const source = fs.readFileSync('assets/demo/Guerry.geojson');
const rows = JSON.parse(source).features;
const keys = rows.map((f) => f.properties.CODE_DE);
assert.deepEqual(polygons.keys, keys);
assert.deepEqual(csv.keys, keys.slice().reverse());
let projectionError = 0,
  missing = 0;
for (const [i, { properties: p, geometry: g }] of rows.entries()) {
  const j = rows.length - i - 1;
  for (const [field, value] of Object.entries(p)) {
    assert.equal(csv.rows[j][csv.columns.indexOf(field)], value, field);
    assert.equal(polygons.rows[i][polygons.columns.indexOf(field)], value, field);
  }
  const optional = csv.rows[j][csv.columns.indexOf('Optional')];
  assert.equal(optional, j % 3 ? j : null);
  if (optional === null) missing++;
  assert.equal(csv.rows[j][csv.columns.indexOf('Note')], 'source; "Guerry"\n' + p.CODE_DE);
  const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
  assert.deepEqual(polygons.geometries[i].Polygons, polys);
  for (const k of [0, 1])
    projectionError = Math.max(projectionError, Math.abs(csv.geometries[j].Point[k] - polys[0][0][0][k]));
}
assert(projectionError < 1e-10 && missing === 29);
const result = {
  stage: 'M3',
  passed: true,
  baselineChecks: 24,
  sourceSHA256: sha(source),
  rows: rows.length,
  sourceFields: 26,
  csvFields: csv.columns.length,
  additionalMissing: missing,
  browser: verified.browser,
  adapter: verified.adapter,
  architecture: verified.architecture,
  desktopToWebSHA256: sha(bytes('desktop.gdan')),
  webToDesktopSHA256: sha(bytes('web.gdan')),
  roundTripBytesExact: true,
  maxProjectionErrorDegrees: projectionError,
  desktopWasmDeltaDegrees: web.projectionDelta,
  selectionCounts: counts,
  selected: b.layers[1].selected,
  breaks: b.layers[1].breaks,
  ...returned,
  workerRestarts: web.worker.restarts,
  pixelChecks: Object.keys(screenshot.pixels),
  restoredFrameSHA256: screenshot.controls.snapshotSha256,
};
fs.writeFileSync(path.join(folder, 'm3.json'), JSON.stringify(result, null, 2) + '\n');
console.log('PASS M3 project exchange, keyed selections, classification, OLS, histogram, GPU pixels');
