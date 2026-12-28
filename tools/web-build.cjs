const fs = require('node:fs');
const esbuild = require('esbuild');
const out = 'dist/web/';
// Outside the static Web directory. The regular offline build has no server API.
esbuild.buildSync({entryPoints:['tools/web-database.cjs'],platform:'node',bundle:true,outfile:'dist/web-database.cjs'});
fs.copyFileSync('node_modules/postgres/package.json','dist/postgres-package.json');
fs.mkdirSync(out + 'guerry', { recursive: true });
esbuild.buildSync({
  entryPoints: { app: 'apps/web/main.ts', worker: 'apps/web/worker.ts', 'sql-worker': 'apps/web/sql-worker.ts' },
  bundle: true,
  minify: true,
  format: 'esm',
  loader: { '.wgsl': 'text', '.png': 'dataurl' },
  outdir: out,
});
fs.copyFileSync('target/wasm32-unknown-unknown/release/geoda_plot_core.wasm', out + 'geoda.wasm');
fs.copyFileSync('apps/web/index.html', out + 'index.html');
esbuild.buildSync({entryPoints:['apps/shared/request53-worker.ts'], bundle:true, outfile:out+'request53.js'});
fs.copyFileSync('assets/demo/MapLibre-LICENSE', out + 'MapLibre-LICENSE.txt');
const samples = Object.keys(require('../apps/shared/samples.json'));
for (const name of samples)
  fs.copyFileSync('assets/demo/' + name + '.geojson', out + name + '.geojson');

for (const name of fs.readdirSync('assets/demo/guerry'))
  fs.copyFileSync('assets/demo/guerry/' + name, out + 'guerry/' + name);
const grid = fs.readFileSync('apps/desktop/table.css', 'utf8');
fs.writeFileSync(
  out + 'style.css',
  fs.readFileSync('apps/web/style.css', 'utf8') + '\n@scope (.table-host){\n' + grid + '\n}'
);
const digest = (data) => require('node:crypto').createHash('sha256').update(data).digest('hex');
fs.writeFileSync(out + 'classroom.html', require('./classroom.cjs')());
require('node:child_process').execFileSync(process.execPath,['apps/sql/build.cjs',out],{stdio:'inherit'});
function sqlFiles(dir) {
  return fs.readdirSync(out + dir,{withFileTypes:true}).flatMap(f =>
    f.isDirectory() ? sqlFiles(dir + f.name + '/') : [dir + f.name]);
}
require('node:child_process').execFileSync(process.execPath,['tools/maplibre.cjs',out]);
const assets = [
  'maplibre-gl-csp.js','maplibre-gl-csp-worker.js','MapLibre-GL-LICENSE.txt',
  'request53.js',
  'sql-worker.js',
  ...sqlFiles('sql/'),
  'classroom.html',
  ...require('./classroom-files.cjs').publish(out),
  'index.html',
  'style.css',
  'app.js',
  'worker.js',
  'geoda.wasm',
  'MapLibre-LICENSE.txt',
  ...samples.map(name => name + '.geojson'),
  ...fs
    .readdirSync(out + 'guerry')
    .sort()
    .map((name) => 'guerry/' + name),
];
const manifest = Object.fromEntries(assets.map((name) => [name, digest(fs.readFileSync(out + name))]));
const template = esbuild.transformSync(fs.readFileSync('apps/web/offline.ts', 'utf8'), {loader:'ts'}).code;
const version = digest(JSON.stringify(manifest) + template);
fs.writeFileSync(
  out + 'offline.js',
  'const BUILD_ID=' +
    JSON.stringify(version) +
    ';\nconst ASSETS=' +
    JSON.stringify(manifest) +
    ';\n' +
    template
);
