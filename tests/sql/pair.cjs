// Run via node tests/sql/pair.cjs after building the SQL assets.
const { readFileSync, writeFileSync, mkdtempSync, rmSync } = require('node:fs');
const path = require('node:path');
const { spawn, execFileSync } = require('node:child_process');
const { createServer } = require('node:http');
const { strict: assert } = require('node:assert');
const arrow = require('apache-arrow');
const temp = mkdtempSync(path.join(require('node:os').tmpdir(), 'sql-pair-'));
const geoJSON = 'assets/demo/Guerry.geojson';
const fixture = arrow.tableFromArrays({
  __geoda_id: arrow.vectorFromArray(['01', '75', 'AB'], new arrow.Utf8()),
  missing: arrow.vectorFromArray([null, null, null], new arrow.Null()),
  val: arrow.vectorFromArray([3, 1, null], new arrow.Float64()),
  geometry: arrow.vectorFromArray(
    [Buffer.from('010100000000000000000000000000000000000000', 'hex'), null, null],
    new arrow.Binary()
  ),
});
const field = fixture.schema.fields.at(-1);
field.metadata.set('ARROW:extension:name', 'geoarrow.wkb');
field.metadata.set('ARROW:extension:metadata', '{"crs_type":"authority_code","crs":"OGC:CRS84"}');
const ipc = arrow.tableToIPC(fixture);
const files = ['geojson', 'fgb', 'gpkg', 'shp', 'kml', 'projected'];
function sample(ext) {
  if (ext === 'geojson') return [{ name: 'Guerry.geojson', bytes: readFileSync(geoJSON) }];
  const name = ext === 'projected' ? 'projected.gpkg' : 'Guerry.' + ext,
    dest = path.join(temp, name);
  execFileSync('ogr2ogr', [dest, geoJSON, ...(ext === 'projected' ? ['-t_srs', 'EPSG:3857'] : [])]);
  if (ext === 'projected') return [{ name, bytes: readFileSync(dest) }];
  return (ext === 'shp' ? ['shp', 'dbf', 'shx', 'prj'] : [ext]).map((f) => ({
    name: 'Guerry.' + f,
    bytes: readFileSync(path.join(temp, 'Guerry.' + f)),
  }));
}
const datasets = Object.fromEntries(files.map((ext) => [ext, sample(ext)]));
const profile = process.argv[3];
const streams = {};
if (profile) {
  for (const name of ['Guerry', 'Points'])
    streams[name] = readFileSync(path.join(profile, name + '.arrow'));
}
async function check(createEngine, read, files, profile) {
  const e = await createEngine();
  const out = {};
  try {
    out.version = (await e.query('SELECT version()')).rows;
    out.drivers = (
      await e.query(
        "SELECT short_name FROM ST_Drivers() WHERE short_name IN ('GeoJSON','GPKG','FlatGeobuf','ESRI Shapefile','KML') ORDER BY 1"
      )
    ).rows;
    const ipc = await read('ipc');
    await e.register('geoda', ipc);
    out.transferred = ipc.byteLength === 0;
    out.nulls = (await e.query('SELECT count(missing) FROM geoda')).rows;
    await e.query('CREATE TEMP TABLE scratch AS SELECT val, __geoda_id FROM geoda');
    out.window = (
      await e.query(
        'WITH ranked AS (SELECT row_number() OVER (ORDER BY val) n,* FROM scratch) SELECT __geoda_id FROM ranked WHERE n=2'
      )
    ).rows;
    out.binary = (await e.query('SELECT geometry FROM geoda ORDER BY val')).rows;
    out.sql = (
      await e.query(
        'SELECT list(__geoda_id ORDER BY val) AS __geoda_ids, sum(val), count(*), max(ST_AsText(geometry)) FROM geoda'
      )
    ).rows;
    for (const ext of files) {
      const input = await read(ext);
      await e.importFile('overlay', input);
      const result = await e.readSpatial(await read(ext));
      const features = JSON.parse(result.geojson).features;
      const distinct = (await e.query('SELECT count(distinct geometry) FROM overlay')).rows[0][0];
      if (ext !== 'kml') {
        const codes = new Set(features.map((f) => f.properties.CODE_DE));
        if (codes.size !== 85 || !codes.has('01') || !codes.has('75')) throw Error('Changed keys: ' + ext);
      }
      const boxes = (
        await e.query('SELECT round(min(ST_XMin(geometry)),6),round(max(ST_YMax(geometry)),6) FROM overlay')
      ).rows[0];
      out[ext] = [result.crs, features.length, distinct, ...boxes];
    }
    out.rejected = 0;
    for (const q of [
      "SELECT * FROM read_csv('/unmounted.csv')",
      'SET enable_external_access=true',
      'RESET enable_external_access',
      'SET lock_configuration=false',
      "SET allowed_directories=['/']",
    ]) {
      try {
        await e.query(q);
        throw Error('accepted external access');
      } catch (err) {
        if (!/disabled|locked|Permission|Cannot change/i.test(err.message)) throw err;
        out.rejected++;
      }
    }
    try {
      await e.importFile(
        'overlay',
        (await read('shp')).filter((f) => !f.name.endsWith('.prj'))
      );
      throw Error('accepted missing CRS');
    } catch (err) {
      if (!/CRS/.test(err.message)) throw err;
      out.rejected++;
    }
    out.kept = (await e.query('SELECT count(*) FROM overlay')).rows;
    const large = await e.query('SELECT * FROM range(100001)');
    out.limit = [large.truncated, large.rows.length, large.rows.at(-1)[0]];
    if (profile) {
      out.costs = {};
      out.summary = {};
      for (const sample of ['Guerry', 'Points']) {
        const data = await read(sample);
        const bytes = data.byteLength;
        const begin = performance.now();
        await e.register('features', data);
        const registerMs = performance.now() - begin;
        const query = 'SELECT count(*), count(geometry), count(DISTINCT __geoda_id), ' +
          'count(*) FILTER (WHERE Litercy > 0.5) FROM features';
        const times = [];
        for (let j = 0; j < 11; j++) {
          const before = performance.now();
          const {rows} = await e.query(query);
          times.push(performance.now() - before);
          if (j && JSON.stringify(rows[0]) !== JSON.stringify(out.summary[sample]))
            throw Error('changing SQL result ' + sample);
          out.summary[sample] = rows[0];
        }
        const firstMs = times.shift();
        const repeat = times.sort((a,b) => a-b);
        out.costs[sample] = {bytes, registerMs, firstMs, medianMs: (repeat[4] + repeat[5])/2, repeats: 10};
      }
    }
  } catch (err) {
    throw Error(JSON.stringify({ out, err: err.message }));
  } finally {
    await e.close();
  }
  return out;
}
const base = 'dist/web/sql/';
const assets = { '/ipc': ipc };
for (const [name, bytes] of Object.entries(streams)) assets['/'+name] = bytes;
for (const ext of files) {
  assets['/' + ext + '.list'] = JSON.stringify(datasets[ext].map((f) => f.name));
  for (const input of datasets[ext]) assets['/' + input.name] = input.bytes;
}
for (const suffix of [
  'duckdb-browser-eh.worker.js',
  'duckdb-eh.wasm',
  'v1.4.3/wasm_eh/parquet.duckdb_extension.wasm',
  'v1.4.3/wasm_eh/spatial.duckdb_extension.wasm',
])
  assets['/sql/' + suffix] = readFileSync(base + suffix);
assets['/'] = `<script src="/run.js"></script>`;
assets[
  '/run.js'
] = `const w=new Worker('/test.js');w.onmessage=e=>fetch('/out',{method:'POST',body:JSON.stringify(e.data)});w.onerror=e=>fetch('/out',{method:'POST',body:JSON.stringify({error:e.message})});`;
assets['/test.js'] = require('esbuild').buildSync({
  stdin: {
    contents: `
import {createEngine} from './apps/sql/web.ts';
async function data(name){
 const bytes=async f=>new Uint8Array(await(await fetch('/'+f)).arrayBuffer());
 if(['ipc','Guerry','Points'].includes(name))return bytes(name);
 const names=await(await fetch('/'+name+'.list')).json();
 return Promise.all(names.map(async name=>({name,bytes:await bytes(name)})))
}
(${check})(createEngine,data,${JSON.stringify(
      files
    )},${!!profile}).then(x=>postMessage(x),e=>postMessage({error:e.message}));
`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
}).outputFiles[0].contents;
async function main() {
  const origHome = process.env.HOME;
  process.env.HOME = temp;
  const native = await check(
    require('../../apps/sql/native.cjs').createEngine,
    async (key) => (key === 'ipc' ? ipc : streams[key] ?? datasets[key]),
    files, !!profile
  );
  process.env.HOME = origHome;
  assert.equal(native.drivers.length, 5);
  assert.deepEqual(native.sql, [[['75', '01', 'AB'], 4, 3, 'POINT (0 0)']]);
  assert.deepEqual(native.window, [['01']]);
  assert.deepEqual(native.nulls, [[0]]);
  assert.deepEqual(native.limit, [true, 100000, 99999]);
  assert.deepEqual(native.kept, [[85]]);
  assert.equal(native.rejected, 6);
  for (const ext of files)
    assert.deepEqual(native[ext], [
      ext === 'projected' ? 'EPSG:3857' : 'EPSG:4326',
      85,
      85,
      -5.139026,
      51.089388,
    ]);
  const requests = new Set();
  let chrome;
  const server = createServer((req, res) => {
    if (req.url.startsWith('/sql/')) requests.add(req.url);
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self'"
    );
    if (req.url === '/out') {
      let body = '';
      req.on('data', (d) => (body += d));
      req.on('end', () => {
        res.end('OK');
        const result = JSON.parse(body);
        complete();
        try {
          assert(!result.error, result.error);
          const { version: nativeVersion, transferred: nativeTransferred, costs: nativeTiming, ...expected } = native;
          const { version: webVersion, transferred: webTransferred, costs: webTiming, ...actual } = result;
          assert.deepEqual(actual, expected);
          assert.equal(nativeTransferred, false);
          assert.equal(webTransferred, true);
          const assetsLoaded = Array.from(requests).sort();
          assert.deepEqual(
            assetsLoaded,
            Object.keys(assets)
              .filter((x) => x.startsWith('/sql/'))
              .sort()
          );
          const report = { passed: true, native, web: result, assets: assetsLoaded };
          if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(report, null, 2) + '\n');
          console.log(
            'PASS Native and Web DuckDB, signed local assets, IPC transfer, 5 vector formats, reprojection and 6 negative controls'
          );
        } catch (e) {
          console.error(e);
          process.exitCode = 1;
        }
      });
    } else if (assets[req.url]) {
      res.setHeader(
        'Content-Type',
        req.url.endsWith('.wasm')
          ? 'application/wasm'
          : req.url.endsWith('.js')
          ? 'text/javascript'
          : req.url === '/'
          ? 'text/html'
          : 'application/octet-stream'
      );
      res.end(assets[req.url]);
    } else {
      res.writeHead(404).end();
    }
  });
  function complete() {
    clearTimeout(timeout);
    chrome.kill();
    server.close();
  }
  const timeout = setTimeout(() => {
    console.error('timeout');
    process.exitCode = 1;
    complete();
  }, 35000);
  server.listen(0, '127.0.0.1', () => {
    chrome = spawn(process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
      '--headless',
      '--disable-background-networking',
      '--enable-logging=stderr',
      '--user-data-dir=' + path.join(temp, 'chrome'),
      'http://127.0.0.1:' + server.address().port,
    ]);
    chrome.stderr.resume();
    chrome.on('exit', () => rmSync(temp, { recursive: true, force: true }));
  });
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
