// Compare the entire result (including every tree edge and fitted value)
// after identical JS parsing and number serialization on the two platforms.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const sha = (data) => require('node:crypto').createHash('sha256').update(data).digest('hex');

const output = path.resolve(process.env.GEODA_RESULTS || 'runs');
fs.mkdirSync(output, { recursive: true });
const dir = fs.mkdtempSync(path.join(output, 'cluster-scale-'));
const run = (file, args) =>
  execFileSync(file, args, {
    stdio: 'inherit',
    env: { ...process.env, GEODA_CLUSTER_OUTPUT: dir },
  });
run('bash', [
  'tools/cargo.sh', 'test', '--release', '--locked', '-p', 'geoda-plot-core',
  '--test', 'cluster_scale', '--', '--nocapture',
]);
run(process.execPath, ['tests/integration/chrome.mts', path.join(dir, 'browser.json'), '--cluster-scale']);
const read = (name) => fs.readFileSync(path.join(dir, name));
const { csv, rows, worker, models } = JSON.parse(read('browser.json'));
assert.equal(rows, 100000);
assert.equal(csv, sha(read('cluster.csv')));
assert.equal(worker.dedicated, true);
assert.equal(worker.wasm, true);
assert.equal(worker.restarts, 0);
for (const model of ['ward', 'kmeans', 'lowess']) {
  const [nativeMs, result] = JSON.parse(read(model + '.json'));
  const web = models[model];
  assert(nativeMs > 0 && web.webMs > 0);
  assert.equal(web.sha256, sha(JSON.stringify(result)), model + ' result mismatch');
  Object.assign(web, { nativeMs });
  if (model === 'lowess') {
    assert.equal(result.length, rows);
    web.fitted = result.length;
  } else {
    assert.equal(result.labels.length, rows);
    Object.assign(web, { sizes: result.sizes, within: result.within, merges: result.merges.length });
    if (model === 'kmeans') {
      web.starts = result.starts;
    } else {
      assert.equal(web.render.paths, 318);
      assert.equal(web.render.slots, rows);
      assert.equal(web.render.map, 'canvas');
      assert(Number.isInteger(web.render.selected) && web.render.selected > 0 && web.render.selected < rows);
      assert(web.render.ms > 0);
    }
  }
}
const report = {
  passed: true, rows, csv, worker, models,
  timing: 'Single run. Native Rust study call vs Chrome Worker round trip including Wasm and reply transfer. Excludes CSV import, plotting and digest checks.',
};
fs.writeFileSync(path.join(output, 'cluster-scale.json'), JSON.stringify(report, null, 2) + '\n');
console.log('PASS 100k Ward, K-Means and LOWESS native / Chrome Worker', models);
