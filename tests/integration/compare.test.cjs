// Run on fresh host output so the negative controls exercise the same wire format.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const source = process.argv[2];
const read = (kind) => JSON.parse(fs.readFileSync(path.join(source, kind + '.json')));
const cases = [
  ['same count, wrong key', (w) => { w['map Paris'].keys = ['01']; }, 'map Paris Web vs desktop'],
  ['missing step', (w) => { delete w.undo; }, 'undo'],
  ['coefficient drift', (w) => { w.scatter.statistics[6] += 1; }, 'scatter Web vs desktop'],
  ['shared regression error', (w, d) => {
    for (const records of [w, d]) records.scatter.statistics[6] += 1;
  }, 'scatter OLS 2'],
];
for (const [name, change, failure] of cases) {
  const folder = fs.mkdtempSync(path.join(source, 'negative-'));
  try {
    const web = read('web');
    const desktop = read('desktop');
    change(web.records, desktop);
    fs.writeFileSync(path.join(folder, 'web.json'), JSON.stringify(web));
    fs.writeFileSync(path.join(folder, 'desktop.json'), JSON.stringify(desktop));
    const run = spawnSync(process.execPath, [path.join(__dirname, 'compare.cjs'), folder], { encoding: 'utf8' });
    assert.equal(run.status, 1, name);
    assert(run.stderr.includes('AssertionError') && run.stderr.includes(failure), name + ' ' + run.stderr.slice(0, 300));
    assert(!fs.existsSync(path.join(folder, 'verified.json')), name);
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
}
console.log('PASS parity gate rejected all four negative controls');
