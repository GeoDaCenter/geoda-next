// Load DuckDB and its extensions from the signed application, outside the checkout.
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');

const sql = `SELECT a.__geoda_id, avg(b.Litercy) AS lag_value
FROM geoda AS a JOIN geoda AS b
  ON ST_Intersects(a.geometry, b.geometry) AND a.__geoda_id <> b.__geoda_id
GROUP BY 1 ORDER BY 1`;

async function packaged(app, file) {
  const { createEngine } = require(path.join(app, 'apps/sql/native.cjs'));
  const db = await createEngine();
  try {
    await db.register('geoda', fs.readFileSync(file));
    const result = await db.query(sql);
    assert.equal(result.rows.length, 85);
    process.stdout.write(JSON.stringify({passed: true, sql, rows: result.rows}));
  } finally {
    await db.close();
  }
}

function transfer(out) {
  const packages = fs.readdirSync(out).filter(name => name.startsWith('mac-'));
  assert.equal(packages.length, 1);
  const bundle = path.join(out, packages[0], 'current', 'GeoDa Next.app');
  execFileSync('codesign', ['--verify', '--deep', '--strict', bundle]);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lag14-'));
  try {
    const native = execFileSync(path.join(bundle, 'Contents/MacOS/GeoDa Next'),
      [__filename, '--packaged', path.join(bundle, 'Contents/Resources/app'), path.join(out, 'Guerry.arrow')],
      {cwd: tmp, env: {...process.env, ELECTRON_RUN_AS_NODE: '1', HOME: tmp, TMPDIR: tmp}});
    fs.writeFileSync(path.join(out, 'native-transfer14.json'), JSON.stringify(JSON.parse(native), null, 2)+'\n');
  } finally {
    fs.rmSync(tmp, {recursive: true, force: true});
  }
  execFileSync(process.execPath, ['tests/integration/offline.cjs', out],
    {stdio: 'inherit', env: {...process.env, GEODA_M14: sql}});
}
if (process.argv[2] === '--packaged') packaged(process.argv[3], process.argv[4]);
else transfer(path.resolve(process.argv[2]));
