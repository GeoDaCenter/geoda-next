const assert = require('node:assert/strict');
const fs = require('node:fs');
const folder = process.argv[2];
const read = (name) => JSON.parse(fs.readFileSync(folder + '/' + name + '.json'));
const desktop = read('desktop'),
  web = read('web');
const labels = [
  'initial',
  'map Paris',
  'scatter',
  'histogram',
  'sorted view',
  'table first row',
  'table Shift range',
  'undo',
  'table toggle',
  'table subtract',
  'clear',
  'shp',
  'shp map',
  'shp scatter',
  'shp histogram',
  'shp table',
  'shp clear',
  'theme Crm_prs',
  'theme 4',
  'theme equal',
  'theme jenks',
  'theme Wealth',
  'theme Infants',
  'new axes',
];
assert.deepEqual(Object.keys(web.records), labels);
const props = JSON.parse(fs.readFileSync('assets/demo/Guerry.geojson')).features.map((f) => f.properties);
const within = (x, y) =>
  x === y || (Number.isFinite(x) && Number.isFinite(y) && Math.abs(x - y) <= 1e-9 * Math.max(1, Math.abs(y)));
for (const label of labels) {
  const d = desktop[label];
  assert.deepEqual(web.records[label], d, label + ' Web vs desktop');
  const { x, y, field, breaks, legend } = d.theme;
  const X = props.map((p) => p[x]),
    Y = props.map((p) => p[y]);
  const ext = [Math.min(...X), Math.max(...X), Math.min(...Y), Math.max(...Y)];
  assert.deepEqual(d.statistics.slice(0, 4), ext);
  const chosen = (p) => d.keys.includes(p.CODE_DE);
  const selected = props.filter(chosen);
  assert.equal(selected.length, d.keys.length);
  const bins = (rows) =>
    rows.reduce((counts, p) => {
      counts[Math.min(7, Math.floor((8 * (p[x] - ext[0])) / (ext[1] - ext[0])))]++;
      return counts;
    }, Array(8).fill(0));
  assert.deepEqual(bins(props), d.total);
  assert.deepEqual(bins(selected), d.bins);
  const counts = legend.map(() => 0);
  // GeoDa quantiles assign ties to the middle classes. Equal and Jenks
  // in this workflow use inclusive upper bounds throughout.
  const split = d.theme.method === 'geoquantile' ? Math.ceil(breaks.length / 2) : 0;
  props.forEach((p, i) => {
    const index = breaks.filter((b, j) => j < split ? p[field] >= b : p[field] > b).length;
    counts[index]++;
    assert.equal('#' + Buffer.from(d.colors[i]).toString('hex'), legend[index].color);
  });
  assert.deepEqual(
    counts,
    legend.map((l) => l.count)
  );
  assert.deepEqual(
    d.legend,
    legend.map((l) => [l.color, l.count])
  );
  // Two-pass centered calculation, independent of the Rust online moments.
  const fit = (rows) => {
    const sum = (f) => rows.reduce((s, p) => s + f(p), 0);
    const mx = sum((p) => p[x]) / rows.length,
      my = sum((p) => p[y]) / rows.length;
    const xx = sum((p) => (p[x] - mx) ** 2);
    if (!xx) return [null, null];
    const slope = sum((p) => (p[x] - mx) * (p[y] - my)) / xx;
    return [slope, my - slope * mx];
  };
  const expected = [...fit(props), ...fit(selected), ...fit(props.filter((p) => !chosen(p)))];
  expected.forEach((v, i) => assert(within(d.statistics[i + 4], v), label + ' OLS ' + i));
}
assert.equal(desktop.initial.theme.method, 'geoquantile');
assert.equal(desktop.initial.theme.breaks.length, 4);
[23, 31, 43, 55].forEach((cut, i) => assert(within(desktop.initial.theme.breaks[i], cut)));
assert.deepEqual(desktop.initial.theme.legend.map(l => l.count), [15, 17, 20, 16, 17]);
assert.deepEqual(desktop['theme jenks'].theme.breaks, [13945, 19602, 26747]);
assert.deepEqual(desktop['new axes'].keys, ['29', '30', '42', '56', '79', '81', '82']);
for (const [a, b] of [
  ['shp', 'initial'],
  ['shp map', 'map Paris'],
  ['shp scatter', 'scatter'],
  ['shp histogram', 'histogram'],
])
  assert.deepEqual(desktop[a], desktop[b]);
const result = {
  passed: true,
  browser: web.browser,
  adapter: web.adapter,
  architecture: web.architecture,
  dpr: web.dpr,
  checkpoints: labels.map((label) => {
    const { keys, statistics, bins, rev, theme } = desktop[label];
    return { label, keys, rev, bins, statistics, breaks: theme.breaks };
  }),
};
fs.writeFileSync(folder + '/verified.json', JSON.stringify(result, null, 2) + '\n');
console.log(
  'PASS cross-platform Guerry parity:',
  labels.length,
  'checkpoints; verified native, browser and independent calculations.'
);
