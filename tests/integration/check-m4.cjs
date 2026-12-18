// The oracle is produced by tests/reference/legacy.py, without loading GeoDa Next.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const hash = (bytes) => require('node:crypto').createHash('sha256').update(bytes).digest('hex');
const baseline = JSON.parse(fs.readFileSync(path.join(__dirname, '../reference/guerry-legacy.json')));
const source = fs.readFileSync('assets/demo/Guerry.geojson');
const rows = JSON.parse(source).features.map((f) => f.properties);
const ids = rows.map((r) => r.CODE_DE);
const cases = ['queen', 'rook', 'main'];
const expectLinks = { map: 1, scatter: 19, histogram: 12, table: 1, moran: 31, cluster: 1, significance: 1 };
const numeric = ['local', 'z', 'lag'];
function compare(native, web) {
  assert.equal(hash(source), baseline.sourceSHA256);
  assert.equal(native.recovered, true);
  assert.equal(web.recovered, true);
  assert.equal(web.exchange, true);
  assert.equal(web.cancelled, true);
  assert.equal(native.cancelled, true);
  assert.deepEqual(native.sorted, ['15']);
  const localI = baseline.cases.rook.stats.local;
  assert.equal(web.sorted, ids[localI.indexOf(Math.min(...localI))]);
  assert.equal(new Set(native.windows).size, 6);
  assert.equal(native.windows.length, 6);
  assert.deepEqual(native.links, web.links);
  assert.deepEqual(Object.keys(web.links).sort(), Object.keys(expectLinks).sort());
  const { selected, ...filtered } = native.filtered;
  const preserved = selected.map(i => filtered.keys[i]);
  assert.deepEqual(preserved, ['75']);
  assert.deepEqual(filtered,web.filtered);
  assert.equal(filtered.config.alpha,0.05/85);
  assert.deepEqual(filtered.stats.p,baseline.cases.queen.stats.p);
  assert(filtered.stats.cluster.every(v=>v===0));
  const summary = {};
  for (const name of cases) {
    const { selected, ...d } = native[name],
      w = web[name],
      ref = baseline.cases[name];
    assert.deepEqual(d, w, name + ' desktop/Web');
    assert.deepEqual(w.keys, ids);
    assert.deepEqual(ref.keys, ids);
    assert.deepEqual(w.config, ref.config);
    const lines = w.weights.gal.trimEnd().split('\n');
    assert.equal(lines.shift(), '0 85 layer __key__');
    for (const [i, key] of ids.entries()) {
      const neighbors = ref.neighbors[i];
      assert.equal(lines.shift(), key + ' ' + neighbors.length);
      assert.deepEqual(lines.shift().split(' '), neighbors, key + ' adjacency');
    }
    assert.equal(lines.length, 0);
    const { stats: s } = w;
    const maxError = {};
    for (const key of [
      'exceed',
      'quadrant',
      'significance',
      'cluster',
      'p',
      'local_hash',
      'global_hash',
      'global_le',
      'global_p',
    ])
      assert.deepEqual(s[key], ref.stats[key], name + ' ' + key);
    for (const key of [...numeric, 'moran']) {
      const actual = [s[key]].flat(),
        expected = [ref.stats[key]].flat();
      assert.equal(actual.length, key === 'moran' ? 1 : 85);
      maxError[key] = Math.max(
        ...actual.map((v, i) => {
          assert(Number.isFinite(v) && Number.isFinite(expected[i]));
          return Math.abs(v - expected[i]);
        })
      );
      assert(maxError[key] <= 1e-12, name + ' ' + key + ' exceeds tolerance');
    }
    const counts = Array(7).fill(0);
    for (const [i, p] of s.p.entries()) {
      const n = s.exceed[i],
        B = w.config.permutations;
      assert.equal(p, (1 + Math.min(n, B - n)) / (B + 1));
      assert.equal(s.cluster[i], p <= w.config.alpha ? s.quadrant[i] : 0);
      counts[s.cluster[i]]++;
    }
    summary[name] = {
      ...w.config,
      links: w.weights.links,
      clusters: counts,
      moran: s.moran,
      globalP: s.global_p,
      localHash: s.local_hash,
      globalHash: s.global_hash,
      maxError,
    };
  }
  for (const key of ['map', 'cluster', 'significance']) assert.deepEqual(web.links[key], ['75']);
  assert.deepEqual(web.links.table, ['01']);
  const { z, lag } = baseline.cases.queen.stats;
  const range = Math.ceil(Math.max(...z.map(Math.abs), ...lag.map(Math.abs)));
  const box = (x, y) => x >= 0.26 && x <= 0.59 && y >= 0.22 && y <= 0.66;
  const pick = (fn) =>
    rows
      .filter(fn)
      .map((r) => r.CODE_DE)
      .sort();
  assert.deepEqual(
    web.links.moran,
    pick((r, i) => box(0.5 + z[i] / (2 * range), 0.5 - lag[i] / (2 * range)))
  );
  assert.deepEqual(
    web.links.scatter,
    pick((r) => box((r.Litercy - 12) / 62, (37014 - r.Crm_prs) / 31131))
  );
  assert.deepEqual(
    web.links.histogram,
    pick((r) => Math.floor(((r.Litercy - 12) * 8) / 62) === 2)
  );
  for (const [key, count] of Object.entries(expectLinks)) assert.equal(web.links[key].length, count, key);
  return {
    stage: 'M4',
    passed: true,
    revision: baseline.revision,
    sourceSHA256: baseline.sourceSHA256,
    rows: 85,
    projectBytesExact: true,
    cancellation: true,
    inference: {threshold:filtered.config.alpha, significant:0, preservedSelection:preserved[0]},
    localComparisons: 255,
    nativeWindows: native.windows.length,
    selectionCounts: expectLinks,
    cases: summary,
  };
}
if (require.main === module) {
  const folder = process.argv[2];
  const read = (kind) => JSON.parse(fs.readFileSync(path.join(folder, kind + '-spatial.json')));
  const d = read('native'),
    w = read('web');
  const result = compare(d, w);
  // Negative controls include identical errors in both ports.
  for (const change of [
    (a) => {
      a.filtered.stats.cluster[0] = 1;
    },
    (a) => {
      a.queen.stats.exceed[3]++;
    },
    (a) => {
      a.main.stats.global_hash = 'wrong';
    },
    (a) => {
      a.rook.stats.cluster[2] = 99;
    },
    (a) => {
      a.queen.stats.local[0] += 0.001;
    },
    (a) => {
      a.links.cluster = ['01'];
    },
    (a) => {
      a.rook.weights.gal = a.rook.weights.gal.replace('01 4', '01 5');
    },
  ]) {
    const n = structuredClone(d),
      b = structuredClone(w);
    change(n);
    change(b);
    assert.throws(() => compare(n, b), { name: 'AssertionError' });
  }
  fs.writeFileSync(path.join(folder, 'm4.json'), JSON.stringify(result, null, 2) + '\n');
  console.log(
    'PASS M4 six drawing surfaces + table, 255 local tests, legacy permutations and 7 negative controls'
  );
}
module.exports = compare;
