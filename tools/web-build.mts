import fs from 'node:fs';
import esbuild from 'esbuild';
import SamplesData from '../apps/shared/samples.json' with {type:'json'};
import * as NodeCrypto from 'node:crypto';
import Classroom from './classroom.mts';
import * as NodeChild_Process from 'node:child_process';
import * as ClassroomFiles from './classroom-files.mts';
const out = 'dist/web/';
// Outside the static Web directory. The regular offline build has no server API.
esbuild.buildSync({entryPoints:['tools/web-database.mts'],platform:'node',bundle:true,outfile:'dist/web-database.cjs'});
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
esbuild.buildSync({entryPoints:['apps/shared/source-request-worker.ts'], bundle:true, outfile:out+'source-request-worker.js'});
fs.copyFileSync('assets/demo/MapLibre-LICENSE', out + 'MapLibre-LICENSE.txt');
const samples = Object.keys(SamplesData);
for (const name of samples)
  fs.copyFileSync('assets/demo/' + name + '.geojson', out + name + '.geojson');

for (const name of fs.readdirSync('assets/demo/guerry'))
  fs.copyFileSync('assets/demo/guerry/' + name, out + 'guerry/' + name);
const grid = fs.readFileSync('apps/desktop/table.css', 'utf8');
fs.writeFileSync(
  out + 'style.css',
  fs.readFileSync('apps/web/style.css', 'utf8') + '\n@scope (.table-host){\n' + grid + '\n}'
);
const digest = (data:string|Buffer) => NodeCrypto.createHash('sha256').update(data).digest('hex');
fs.writeFileSync(out + 'classroom.html', Classroom());
NodeChild_Process.execFileSync(process.execPath,['apps/sql/build.mts',out],{stdio:'inherit'});
function sqlFiles(dir:string):string[] {
  return fs.readdirSync(out + dir,{withFileTypes:true}).flatMap(f =>
    f.isDirectory() ? sqlFiles(dir + f.name + '/') : [dir + f.name]);
}
NodeChild_Process.execFileSync(process.execPath,['tools/maplibre.mts',out]);
const assets = [
  'maplibre-gl-csp.js','maplibre-gl-csp-worker.js','MapLibre-GL-LICENSE.txt',
  'source-request-worker.js',
  'sql-worker.js',
  ...sqlFiles('sql/'),
  'classroom.html',
  ...ClassroomFiles.publish(out),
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
// Show the installed size without fetching the offline manifest on startup.
const index = fs.readFileSync('apps/web/index.html', 'utf8');
const bytes = assets.reduce((total, name) =>
  total + (name === 'index.html' ? Buffer.byteLength(index) : fs.statSync(out + name).size), 0);
fs.writeFileSync(out + 'index.html', index.replace('__OFFLINE_MIB__', String(Math.ceil(bytes / 2 ** 20))));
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
