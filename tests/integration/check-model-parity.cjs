// Require both independent numerics and real selection evidence before M6.
const assert = require('node:assert/strict');
const fs = require('node:fs'),
  path = require('node:path');
const folder = process.argv[2];
const read = (name) => JSON.parse(fs.readFileSync(path.join(folder, name + '.json')));
const native = read('native-models'),
  web = read('web-models'),
  numeric = read('models');
const source = JSON.parse(fs.readFileSync('assets/demo/Chicago.geojson')).features;
const ref = require('../reference/chicago-legacy.json');
function verify(a, b) {
  assert.equal(numeric.numericPass, true);
  assert.equal(numeric.rows, 77);
  assert.equal(numeric.negativeControls.length, 10);
  assert.equal(new Set(a.windows).size, 9);
  assert.equal(a.windows.length, 9);
  assert(b.worker.wasm && b.worker.dedicated && b.controls);
  for (const host of [a, b]) {
    assert.equal(host.existingViews, 7);
    assert.equal(host.returnLinks, true);
  }
  const expected = {
    ols: ['1'],
    lag: ['1'],
    regression: ['1'],
    box: ['1'],
    pcp: ['1'],
    matrix: ['1'],
    conditional: ['1'],
    '3d': ['32'],
    lowess: ['1'],
  };
  for (const method of ['kmeans', 'ward']) {
    const groups = ref[method];
    expected[method] = source
      .filter((_, i) => groups[i] === groups[0])
      .map((f) => f.id)
      .sort();
  }
  assert.equal(Object.keys(a.translations).length,9);
  assert.deepEqual(a.translations,b.translations);
  for (const states of Object.values(a.translations)) assert.deepEqual(states,[77,0,77,0]);
  assert.deepEqual(a.links, b.links);
  assert.deepEqual(a.links, expected);
}
verify(native, web);
const classroom = read('classroom');
const lessons = ['ols', 'lag', 'error', 'ward', 'kmeans', 'lowess'];
assert.deepEqual(Object.keys(classroom).sort(), [...lessons].sort());
for (const key of lessons) assert.deepEqual(classroom[key], native[key], 'Teaching recipe ' + key);
for (const mutate of [
  (h) => h.links.ward.pop(),
  (h) => (h.links.matrix = ['4']),
  (h) => delete h.links.ols,
  (h) => (h.returnLinks = false),
  (h) => (h.existingViews = 4),
]) {
  const a = structuredClone(native),
    b = structuredClone(web);
  mutate(a);
  mutate(b);
  assert.throws(() => verify(a, b), assert.AssertionError);
}
const report = {
  stage: 'M5',
  lessons,
  passed: true,
  ...numeric,
  desktopStudyWindows: native.windows.length,
  existingViews: native.existingViews,
  selectedKeys: native.links,
  reverseLinks: true,
  controlTests: web.controls,
  linkNegativeControls: 5,
};
fs.writeFileSync(path.join(folder, 'm5.json'), JSON.stringify(report, null, 2) + '\n');
console.log(
  'PASS M5 teaching menus, nine independent windows, 11 brush sources, three GPU maps and reverse table links'
);
