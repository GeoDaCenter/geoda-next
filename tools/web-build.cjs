const fs = require('node:fs');
const esbuild = require('esbuild');
const out = 'dist/web/';
fs.mkdirSync(out + 'guerry', { recursive: true });
esbuild.buildSync({
  entryPoints: { app: 'apps/web/main.js', worker: 'apps/web/worker.js' },
  bundle: true,
  minify: true,
  format: 'esm',
  loader: { '.wgsl': 'text' },
  outdir: out,
});
fs.copyFileSync('target/wasm32-unknown-unknown/release/geoda_plot_core.wasm', out + 'geoda.wasm');
fs.copyFileSync('apps/web/index.html', out + 'index.html');
fs.copyFileSync('assets/demo/MapLibre-LICENSE', out + 'MapLibre-LICENSE.txt');
for (const name of ['Chicago', 'SIDS', 'Spirals'])
  fs.copyFileSync('assets/demo/' + name + '.geojson', out + name + '.geojson');
fs.copyFileSync('assets/demo/Guerry.geojson', out + 'Guerry.geojson');
for (const name of fs.readdirSync('assets/demo/guerry'))
  fs.copyFileSync('assets/demo/guerry/' + name, out + 'guerry/' + name);
const grid = fs.readFileSync('apps/desktop/table.css', 'utf8');
fs.writeFileSync(
  out + 'style.css',
  fs.readFileSync('apps/web/style.css', 'utf8') + '\n@scope (.table-host){\n' + grid + '\n}'
);
const digest = (data) => require('node:crypto').createHash('sha256').update(data).digest('hex');
fs.writeFileSync(out + 'classroom.html', require('./classroom.cjs')());
const assets = [
  'classroom.html',
  'index.html',
  'style.css',
  'app.js',
  'worker.js',
  'geoda.wasm',
  'MapLibre-LICENSE.txt',
  'Chicago.geojson',
  'SIDS.geojson',
  'Spirals.geojson',
  'Guerry.geojson',
  ...fs
    .readdirSync(out + 'guerry')
    .sort()
    .map((name) => 'guerry/' + name),
];
const manifest = Object.fromEntries(assets.map((name) => [name, digest(fs.readFileSync(out + name))]));
const template = fs.readFileSync('apps/web/offline.js', 'utf8');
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
