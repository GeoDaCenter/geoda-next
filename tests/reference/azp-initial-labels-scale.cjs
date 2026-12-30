// Synthetic polygon test. Times include parsing and exclude UI and builds.
const {compare,hash}=require('./large-sample-engines.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const width = 400;
const height = 250;
const rows = width * height;
const k = 64;
const output = path.resolve(process.env.GEODA_RESULTS || 'runs');
fs.mkdirSync(output, { recursive: true });
const dir = fs.mkdtempSync(path.join(output, 'azp-scale-'));
const geoPath = path.join(dir, 'grid.geojson');
const spec = {
  model: 'cluster_tool', method: 'azp', x: ['x', 'y'],
  options: { k, seed: 12345, weights: 'queen', search: 'azp', transform: 'zscore' },
};
const side = 1 / 16;
const geo = Buffer.from(JSON.stringify({
  type: 'FeatureCollection',
  features: Array.from({ length: rows }, (_, i) => {
    const x = (i % width) * side;
    const y = Math.floor(i / width) * side;
    const ring = [[x, y], [x + side, y], [x + side, y + side], [x, y + side], [x, y]];
    return { type: 'Feature', id: i, properties: { x, y }, geometry: { type: 'Polygon', coordinates: [ring] } };
  }),
}));
fs.writeFileSync(geoPath, geo);
const {native,wasm,timings}=compare(geoPath,geo,dir,spec);

// Check membership and connectivity without using the Rust weights builder.
// Queen neighbors are exactly the eight cells touching this one.
const { values, groups, metrics } = native;
assert.equal(values.length, rows);
assert.equal(groups.length, k);
assert(metrics.withinSS < metrics.initialSS && metrics.moves > 0);
const seen = new Uint8Array(rows);
let ss = 0;
for (const [g, { slots }] of groups.entries()) {
  assert(slots.length > 0 && slots.length === metrics.sizes[g]);
  let reached = 0;
  const queue = [slots[0]];
  seen[slots[0]] = 1;
  while (queue.length) {
    const i = queue.pop();
    reached++;
    const x = i % width;
    const y = Math.floor(i / width);
    for (let u = Math.max(0, x - 1); u <= Math.min(width - 1, x + 1); u++) {
      for (let v = Math.max(0, y - 1); v <= Math.min(height - 1, y + 1); v++) {
        const j = v * width + u;
        if (values[j] === g + 1 && !seen[j]) {
          seen[j] = 1;
          queue.push(j);
        }
      }
    }
  }
  assert.equal(reached, slots.length);
  for (const [a, i] of slots.entries()) {
    assert.equal(values[i], g + 1);
    assert(seen[i] && (a === 0 || slots[a - 1] < i));
  }
  for (const n of [width, height]) {
    const coord = (i) => n === width ? i % width : Math.floor(i / width);
    const mean = slots.reduce((s, i) => s + coord(i), 0) / slots.length;
    // Z-scores for an equally repeated discrete uniform 0..n-1.
    const variance = (n * n - 1) * rows / (12 * (rows - 1));
    for (const i of slots) ss += (coord(i) - mean) ** 2 / variance;
  }
}
assert(seen.every(Boolean));
assert(Math.abs(ss - metrics.withinSS) < 1e-7);
const result = {
  passed: true, timings, rows, width, height, spec, metrics, independentSS: ss, connected: k,
  engines: ['Native Rust study', 'Rust workspace Wasm in Node'], synthetic: true,
  inputSHA256: hash(geo), nativeSHA256: hash(JSON.stringify(native)), wasmSHA256: hash(JSON.stringify(wasm)),
};
assert.equal(result.nativeSHA256, result.wasmSHA256);
fs.writeFileSync(path.join(output, 'azp-scale.json'), JSON.stringify(result, null, 2) + '\n');
console.log('PASS 100,000 polygon AZP, 64 connected regions, native and Wasm', metrics.withinSS);
