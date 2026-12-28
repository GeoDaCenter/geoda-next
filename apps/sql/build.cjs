// Install the signed extensions for the engines pinned in package-lock.json.
// Prefer verified local copies. Downloads happen at build time only.
const { mkdirSync, readFileSync, writeFileSync, copyFileSync, existsSync } = require('node:fs');
const { createHash } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { gunzipSync } = require('node:zlib');
const path = require('node:path');

const root = path.resolve(__dirname, '../..');
const native = process.argv[2] === '--native';
const out = native ? path.join(root, 'dist/sql-native') : path.resolve(process.argv[2] || 'dist/web', 'sql');
const wasm = 'v1.4.3/wasm_eh';
const mac = 'v1.4.4/osx_arm64';

function extension(target, name, expected) {
  const web = target === wasm;
  const file = name + '.duckdb_extension' + (web ? '.wasm' : '');
  const dest = path.join(out, web ? target : '', file);
  const local = path.join(
    require('node:os').homedir(),
    '.duckdb/extensions',
    web ? 'extensions.duckdb.org' : '',
    target,
    file
  );
  mkdirSync(path.dirname(dest), { recursive: true });
  const hash = (buffer) => createHash('sha256').update(buffer).digest('hex');
  if (existsSync(dest) && hash(readFileSync(dest)) === expected) return;
  let bytes;
  if (existsSync(local)) bytes = readFileSync(local);
  if (!bytes || hash(bytes) !== expected) {
    const url = 'https://extensions.duckdb.org/' + target + '/' + file + (web ? '' : '.gz');
    bytes = execFileSync(
      'curl',
      ['--fail', '--silent', '--show-error', '--max-time', '120', '--proto', '=https', url],
      { maxBuffer: 128 * 1024 * 1024 }
    );
    if (!web) bytes = gunzipSync(bytes);
  }
  if (hash(bytes) !== expected) throw Error('Unexpected DuckDB extension digest for ' + file);
  writeFileSync(dest, bytes);
}
if (native) {
  if (process.platform !== 'darwin' || process.arch !== 'arm64')
    throw Error('Native SQL currently packaged for macOS arm64');
  extension(mac, 'nanoarrow', 'e64477ae3b286bdc31cd2b30f17c93ead73e5e7e7a3156754cbf82034ddf1cfd');
  extension(mac, 'spatial', '21a2d9de1bc82fde782b8b55822b5c5e94c487be8f239dff2f8241ffcc869f55');
} else {
  mkdirSync(out,{recursive:true});
  const gdal=path.join(root,'node_modules/gdal3.js');
  for(const file of ['gdal3.js','gdal3WebAssembly.wasm','gdal3WebAssembly.data'])
    copyFileSync(path.join(gdal,'dist/package',file),path.join(out,file));
  copyFileSync(path.join(gdal,'LICENSE'),path.join(out,'GDAL3-LICENSE.txt'));
  copyFileSync(path.join(__dirname,'vector-export.cjs'),path.join(out,'vector-export.js'));
  require('esbuild').buildSync({entryPoints:[path.join(__dirname,'vector-worker.ts')],outfile:path.join(out,'vector-worker.js')});
  extension(wasm, 'parquet', '22765c8f7dc741cda2b571a66ac7bb355295d7d69a6c37e5315b265672984f55');
  extension(wasm, 'spatial', '04b776946da64a15a7b14501790c75093e38f876acc46b2922f0daeb6aaa1d60');
  for (const file of ['duckdb-browser-eh.worker.js', 'duckdb-eh.wasm'])
    copyFileSync(path.join(root, 'node_modules/@duckdb/duckdb-wasm/dist', file), path.join(out, file));
}

for(const file of ['LICENSE.txt','NOTICE.txt'])
  copyFileSync(path.join(root,'node_modules/apache-arrow',file),path.join(out,'Arrow-'+file));
copyFileSync(path.join(root,'node_modules/@e965/xlsx/LICENSE'),path.join(out,'SheetJS-LICENSE.txt'));

// SQLite is instantiated lazily for GeoPackage saves, with no network access.
const sqlJs = path.join(root,'node_modules/sql.js');
for (const file of native ? ['sql-wasm.js','sql-wasm.wasm'] : ['sql-wasm-browser.wasm'])
  copyFileSync(path.join(sqlJs,'dist',file),path.join(out,file));
for (const file of ['LICENSE','AUTHORS'])
  copyFileSync(path.join(sqlJs,file),path.join(out,'sql.js-'+file+'.txt'));
// saxes 6.0.0 omits LICENSE from its npm package. Full upstream license
// https://github.com/lddubeau/saxes/blob/v6.0.0/LICENSE is kept beside this file.
copyFileSync(path.join(__dirname,'saxes-LICENSE.txt'),path.join(out,'saxes-LICENSE.txt'));
copyFileSync(path.join(root,'node_modules/xmlchars/LICENSE'),path.join(out,'xmlchars-LICENSE.txt'));
