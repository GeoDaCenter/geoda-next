const {selectionPixels} = require('./plot-pixels.cjs');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const folder = process.argv[2];
const read = (key) => JSON.parse(fs.readFileSync(path.join(folder, key + '.json')));
const data = { desktop: read('native-models').plots, web: read('web-models').plots };
const kinds = ['box', 'pcp', 'matrix', 'conditional', '3d', 'lowess'];
function validate(plots) {
  assert.deepEqual(Object.keys(plots).sort(), [...kinds].sort());
  for (const kind of kinds) {
    const { initial, selected, reverse, clear } = plots[kind];
    assert(initial.device && initial.ink > 0 && initial.submissions > 0 && initial.uploads > 0);
    assert.equal(selectionPixels(kind, initial), 0, kind);
    assert.equal(selectionPixels(kind, clear), 0, kind);
    assert.equal(clear.hash, initial.hash, kind + ' clear changed the geometry');
    let prev = initial;
    for (const state of [selected, reverse, clear]) {
      assert.equal(state.device, initial.device);
      assert(state.submissions > prev.submissions, kind + ' stale GPU submission');
      assert(state.ink > 0, kind + ' missing GPU layer');
      assert.notEqual(prev.hash, state.hash, kind + ' stale pixels');
      if (state !== clear) assert(selectionPixels(kind, state) > 0, kind + ' missing selected mark');
      // Only web controls for 3D and conditional change layout between the two brushes.
      if (state !== reverse || !['3d', 'conditional'].includes(kind))
        assert.equal(state.uploads, prev.uploads, kind + ' re-uploaded geometry');
      assert.deepEqual(state.primitives, initial.primitives);
      prev = state;
    }
    const { dots, segments, boxes, bars, curve } = initial.primitives;
    if (kind === 'pcp') assert.equal(segments, 77 * 3);
    else if (kind === 'matrix') {
      assert.equal(dots, 77 * 12);
      assert(bars > 0);
    } else assert.equal(dots, 77);
    if (kind === 'box') assert.equal(boxes, 1);
    if (kind === 'lowess') assert.equal(curve, 76);
  }
}
for (const side of Object.values(data)) validate(side);
for (const k of kinds) assert.deepEqual(data.desktop[k].initial.primitives, data.web[k].initial.primitives);
const concurrent = read('plot-workspace');
assert.equal(concurrent.passed, true);
assert.equal(concurrent.devices, 1);
assert.equal(concurrent.rows, 77);
assert.deepEqual(concurrent.fallback, { views: 6, slot: 6 });
assert.deepEqual(Object.keys(concurrent.plots).sort(), [...kinds].sort());
const mutants = [
  (x) => delete x.box,
  (x) => (x.pcp.selected.opaque = 0),
  (x) => x.matrix.selected.uploads++,
  (x) => (x.lowess.reverse.hash = x.lowess.selected.hash),
  (x) => (x.conditional.clear.hash = 0),
  (x) => (x['3d'].clear.submissions = 0),
];
for (const mutate of mutants) {
  const copy = structuredClone(data.web);
  mutate(copy);
  assert.throws(() => validate(copy), assert.AssertionError);
}
const report = { passed: true, kinds, concurrent, negativeControls: mutants.length };
for (const [host, plots] of Object.entries(data)) {
  report[host] = Object.fromEntries(
    kinds.map((kind) => {
      const { initial, selected, reverse, clear } = plots[kind];
      return [
        kind,
        {
          primitives: initial.primitives,
          hashes: [initial.hash, selected.hash, reverse.hash, clear.hash],
          selectedPixels: [selectionPixels(kind, selected), selectionPixels(kind, reverse)],
          uploads: [initial.uploads, selected.uploads, reverse.uploads, clear.uploads],
        },
      ];
    })
  );
}
fs.writeFileSync(path.join(folder, 'plots.json'), JSON.stringify(report, null, 2) + '\n');
console.log(
  'PASS six plots on both hosts, GPU pixels, static geometry, shared device loss and table recovery'
);
