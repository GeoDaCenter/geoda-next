import {scenarioName} from './scenario-name.mts';
// Serve only this build from a temporary loopback origin. A fresh Chrome
// process runs the in-app test entry and returns its own observations.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import {spawn,type ChildProcess} from 'node:child_process';
import esbuild from 'esbuild';
import {randomUUID} from 'node:crypto';
import {cycles as lessonCycles,webVisit} from '../../apps/shared/visit.ts';
import {bridge} from '../../tools/database-bridge.mts';
import practice from '../../apps/shared/practice.json' with {type:'json'};
import samples from '../../apps/shared/samples.json' with {type:'json'};
import plan from './advanced.mts';
const build = 'dist/web/';
const capacity = process.argv.includes('--capacity');
const sustained = process.argv.includes('--sustained');
const multi = sustained && process.env.GEODA_MULTI === '1';
if (multi && process.env.GEODA_ALLOW_24_WINDOWS !== '1')
  throw Error('Multi-window run deferred. Requires GEODA_ALLOW_24_WINDOWS=1.');
const fallback = process.argv.includes('--fallback');
const project = process.argv.includes('--project');
const layers = process.argv.includes('--layers');
const layerChecks = process.argv.includes('--m3');
const weights = process.argv.includes('--weights');
const spatial = process.argv.includes('--spatial');
const ols = process.argv.includes('--ols');
const models = process.argv.includes('--models');
const clusterScale = process.argv.includes('--cluster-scale');
const ml = process.argv.includes('--ml-scale');
const dense = process.argv.includes('--dense-plots');
const plotSuite = dense || process.argv.includes('--plots');
const classroom = process.argv.includes('--classroom');
const chapters = process.argv.includes('--chapter-ui');
const dataManagerChecks = process.argv.includes('--data14');
const spatialOperationChecks = process.argv.includes('--data15');
const largeLayerChecks = process.argv.includes('--large15');
const selectionChecks = process.argv.includes('--selection16');
const associationChecks=process.argv.includes('--association18');
const rateChecks=process.argv.includes('--rates19');
const multivariateChecks=process.argv.includes('--multivariate20');
const weightsChecks=process.argv.includes('--weights22');
if ((weightsChecks || rateChecks || multivariateChecks) && (sustained || process.env.GEODA_HEADLESS!=='1'))
  throw Error('Chapter UI checks run headlessly. Set GEODA_HEADLESS=1.');
const book=webVisit(process.argv)??0;
if(book && (sustained || capacity || process.env.GEODA_HEADLESS!=='1'))
  throw Error('Use GEODA_HEADLESS=1 for chapter tests, without performance flags.');
const cycles=[141,510].includes(book)?lessonCycles(process.env.GEODA_LESSON_CYCLES):0;
const classroomChecks=book || weightsChecks || multivariateChecks || rateChecks || associationChecks;
const sql = classroomChecks || selectionChecks || largeLayerChecks || spatialOperationChecks || dataManagerChecks || process.argv.includes('--sql13');
const entry = book ? 'scenarios/'+scenarioName(book)+'.web' :
  weightsChecks ? 'web-weights' : multivariateChecks ? 'web-multivariate' :
  rateChecks ? 'web-rates' : associationChecks ? 'web-association' :
  sql ? 'browser' : chapters ? 'web-chapters' : classroom ? 'classroom' : plotSuite ? 'plot-workspace' : ml ? 'ml-scale' : clusterScale
  ? 'cluster-scale'
  : models
  ? 'models'
  : ols
  ? 'ols'
  : spatial
  ? 'spatial'
  : weights
  ? 'weights'
  : layers
  ? 'layers'
  : project
  ? 'project'
  : fallback
  ? 'fallback'
  : sustained
  ? 'sustained'
  : capacity
  ? 'capacity'
  : 'browser';
const frames = Number(process.env.GEODA_FRAMES ?? 3600);
if (sustained && (!Number.isInteger(frames) || frames < 1 || frames > 3600))
  throw Error('GEODA_FRAMES must be an integer in [1,3600]');
const bundle = esbuild.buildSync({
  entryPoints: [`tests/integration/${entry}.ts`],
  minify: sustained,
  define: {
    REGION_GUIDE: JSON.stringify(process.argv.includes('--m12-guide')),
    EXTENDED_GUIDE: JSON.stringify(process.argv.includes('--m11-guide') || process.argv.includes('--m12-guide')),
    ADVANCED_GUIDE: JSON.stringify(process.argv.includes('--advanced-guide') || process.argv.includes('--m11-guide') || process.argv.includes('--m12-guide')),
    ADVANCED_PLAN: JSON.stringify(chapters && process.env.GEODA_ADVANCED ? plan(process.env.GEODA_ADVANCED) : null),
    SENSITIVITY: JSON.stringify(chapters && process.argv.includes('--sensitivity')),
    DENSE_PLOTS: JSON.stringify(dense),
    GEODA_SPATIAL_OPERATIONS: JSON.stringify(spatialOperationChecks),
    GEODA_SELECTION_TOOLS: JSON.stringify(selectionChecks),
    GEODA_LARGE_LAYER: JSON.stringify(largeLayerChecks),
    GEODA_DATA_MANAGER: JSON.stringify(dataManagerChecks),
    GEODA_SQL: JSON.stringify(sql),
    GEODA_BRUSH_GESTURES: JSON.stringify(process.argv.includes("--brush12")),
    GEODA_MAP_PIXELS: JSON.stringify(process.argv.includes('--map-pixels')),
    GEODA_LAYER_ROUNDTRIP: JSON.stringify(layerChecks),
    GEODA_FRAMES: JSON.stringify(frames),
    GEODA_MULTI: JSON.stringify(multi),
    GEODA_LISA_MAP: JSON.stringify(process.env.GEODA_LISA_MAP||''),
    GEODA_LESSON_CYCLES: JSON.stringify(cycles),
    GEODA_RAPID: JSON.stringify(process.env.GEODA_RAPID==="1"),
    GEODA_TEST_TILES: JSON.stringify(process.env.GEODA_TEST_TILES==="1"),
    GEODA_HETERO: JSON.stringify(multi && process.env.GEODA_HETERO === '1'),
    GEODA_BOX_LESSON: JSON.stringify(process.argv.includes('--box-lesson')),
    GEODA_GPU_TIMING: JSON.stringify(multi && process.env.GEODA_GPU_TIMING === '1'),
    GEODA_PIXEL_CHECK: JSON.stringify(multi && process.env.GEODA_PIXEL_CHECK === '1'),
    GEODA_OCCLUDED: JSON.stringify(process.env.GEODA_OCCLUDED === '1'),
  },
  loader: { '.wgsl': 'text', '.png': 'dataurl' },
  bundle: true,
  format: 'esm',
  write: false,
}).outputFiles[0]!.contents;
const output = process.argv[2];
if(!output)throw Error('Specify a test output file.');
const files = new Map<string,string|Uint8Array>();
for (const name of [
  'index.html',
  'style.css',
  'geoda.wasm',
  'worker.js',
  'source-request-worker.js',
  'Guerry.geojson',
  ...fs.readdirSync(build + 'guerry').map((n) => 'guerry/' + n),
])
  files.set('/' + name, fs.readFileSync(build + name));
files.set('/app.js', bundle);
if([74,114,118].includes(book))for(const [name] of practice)
  files.set('/practice/'+name,fs.readFileSync(build+'practice/'+name));
if(book===138)files.set('/desktop138.gda',fs.readFileSync(path.join(path.dirname(output),'desktop138.gda')));
if(book===53)files.set('/source-transport.js',esbuild.transformSync(fs.readFileSync('tests/integration/source-transport.ts','utf8'),{loader:'ts'}).code);
if (sql) {
  const add = (dir:string) => {
    for (const f of fs.readdirSync(build + dir, {withFileTypes:true})) {
      const relative = dir+f.name;
      if (f.isDirectory()) add(relative+'/');
      else files.set('/'+relative, fs.readFileSync(build+relative));
    }
  };
  add('sql/');
  const projects:Record<number,string[]>={
    141:process.env.GEODA_LISA_MAP==='chapterProjects'?['Oaxaca-Averages.gda','Oaxaca-Correlations.gda']:
        process.env.GEODA_LISA_MAP==='chapters67'?['Ceara-Rates.gda','Oaxaca-Histogram.gda','Oaxaca-Linked.gda']:
        process.env.GEODA_LISA_MAP==='cartRestore'?['Ceara-Cartogram.gda']:[],
    57:['Table57.gdan'],
    72:['Chicago72.gdan'],
    77:['Chicago77.shp','Chicago77.prj'],
    81:['Layers81.gdan'],
    82:['Chicago82.zip','Cars82.zip'],
    89:['Cars89.zip'],
    95:['Valid95.gdan'],
    97:['Chicago97.csv'],
    101:['Chicago101.geojson'],
    105:['Chicago101.geojson','Chicago105.csv'],
    113:['Ceara113.csv','Ceara113.tsv'],
    61:['Join61.gdan'],
    63:['Valid63.gdan'],
    65:['Chicago65.xlsx','Chicago65.ods','Chicago65.dbf','Chicago65.csv'],
    22:['ItalyBanks.gdan','Oaxaca.gdan'],
    32:['Weights32Italy.gdan','Weights32Oaxaca.gdan'],
    35:['Weights32Italy.gdan','Weights32Oaxaca.gdan'],
    209:['folder209.json'],
    432:['folder209.json'],
    433:['Mixed433.gpkg'],
    435:['Mixed433.gpkg','Records375.sqlite'],
    436:['Mixed433.gpkg'],
    208:['towns208.mif','towns208.mid','areas208.tab','areas208.map','areas208.id','areas208.dat'],
    207:['towns207.sqlite'],
    380:['Records375.sqlite'],
    434:['Records375.sqlite'],
    378:['Classic.parquet'],
    476:['OaxacaPolys476.arrow'],
    377:['Classic.arrow','Next.arrow','Time.arrow'],
    376:['Classic.parquet','Next.parquet','Time.parquet'],
    390:['towns207.sqlite','Grid390.gpkg'],
    388:['Mixed375.sqlite','Records375.sqlite'],
    489:['Mixed375.sqlite'],
    375:['Mixed375.sqlite','Records375.sqlite'],
    45:['Chicago45.gpkg'],
  };
  for(const name of projects[book]||[])
    files.set('/'+name,fs.readFileSync(path.join(path.dirname(output),name)));
  if (spatialOperationChecks) files.set('/native15.gdan', fs.readFileSync(path.join(path.dirname(output),'native15.gdan')));
  if (selectionChecks) {
    files.set('/native16.gdan',fs.readFileSync(path.join(path.dirname(output),'native16.gdan')));
    files.set('/Carjackings.geojson',fs.readFileSync(build+'Carjackings.geojson'));
  }
  if (largeLayerChecks) files.set('/large15.gdan', fs.readFileSync(path.join(path.dirname(output),'large15.gdan')));
  if (dataManagerChecks) files.set('/native14.gdan', fs.readFileSync(path.join(path.dirname(output),'native14.gdan')));
  files.set('/sql-worker.js', fs.readFileSync(build+'sql-worker.js'));
  if (!weightsChecks && !associationChecks && !rateChecks && !multivariateChecks && !(book>=20)) for (const file of ['regions.fgb','regions.gpkg','Chicago.geojson']) {
    files.set('/'+file,fs.readFileSync(file==='Chicago.geojson'?build+file:path.join(path.dirname(output),file)));
  }
}
if (capacity || sustained || dense) files.set('/Points.geojson', fs.readFileSync('assets/demo/Points.geojson'));
const types:Record<string,string> = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.wasm': 'application/wasm',
};
if (classroom) {
  files.set('/guide.html', fs.readFileSync(build + 'classroom.html'));
  files.set('/checked.html', fs.readFileSync(path.join(path.dirname(output), process.argv.includes('--m12-guide') ? 'm12-classroom.html' : process.argv.includes('--m11-guide') ? 'm11-classroom.html' : process.argv.includes('--advanced-guide') ? 'm10-classroom.html' : process.argv.includes('--ui-guide') ? 'ui-classroom.html' : 'classroom.html')));
}
if (ml) {
  for (const file of ['rook.geojson', 'study.json'])
    files.set('/' + file, fs.readFileSync(path.join(path.dirname(output), file)));
}
if (spatial) files.set('/spatial.gdan', fs.readFileSync(path.join(path.dirname(output), 'spatial.gdan')));
for(const file of ['maplibre-gl-csp.js','maplibre-gl-csp-worker.js'])files.set('/'+file,fs.readFileSync(build+file));
if (chapters || classroomChecks) {
  for (const name of Object.keys(samples)) files.set('/'+name+'.geojson', fs.readFileSync(build+name+'.geojson'));
}
if (models) for (const sample of ['grid','panel']) {
  const name = 'phase5-' + sample + '.geojson';
  files.set('/' + name, fs.readFileSync('tests/reference/' + name));
}
if (chapters || models || plotSuite) files.set('/Chicago.geojson', fs.readFileSync(build + 'Chicago.geojson'));
if (ols) files.set('/chicago.csv', fs.readFileSync('tests/reference/chicago.csv'));
if (weights) files.set('/returned.gdan', fs.readFileSync(path.join(path.dirname(output), 'returned.gdan')));
if (layerChecks) {
  for (const input of ['desktop.gdan', 'Guerry-points.csv'])
    files.set('/' + input, fs.readFileSync(path.join(path.dirname(output), input)));
}
if (project) {
  for (const input of ['fixture.json', 'joined.geojson'])
    files.set('/' + input, fs.readFileSync(path.join(path.dirname(output), input)));
}
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'geoda-web-test-'));
const route = '/' + randomUUID();
const phases = ['blank', 'load', 'ready', 'warmup', 'measure', 'pause'];
// Start isolated Chrome without any of the application assets for a
// whole-process baseline. Keep this origin and window for the entire test.
if (sustained)
  files.set(
    '/empty.html',
    Buffer.from(`<!doctype html><title>GeoDa Next</title>
<script>
const report = phase => fetch('${route}', {method:'POST',body:JSON.stringify({phase})});
report('blank').then(() => setTimeout(async () => {
  await report('load');
  location.replace('${route}');
}, 1000));
</script>`)
  );
let child:ChildProcess|undefined,
  done = false;
function complete(error?:unknown) {
  if (done) return;
  done = true;
  if (error) {
    console.error(error);
    process.exitCode = 1;
  }
  clearTimeout(timeout);
  server.close();
  if (child?.exitCode === null) child.kill('SIGTERM');
}
const dbBridge=[493,332,333,334,338,341,342,372,373,380].includes(book)?bridge('127.0.0.1','49632',book===333||book===338||book===341||book===342||book===372||book===373||book===380):null;
const server = http.createServer((req, res) => {
  if(dbBridge&&req.url==='/geoda-database')return dbBridge(req,res);
  if (req.method === 'POST' && req.url === route) {
    const chunks:Buffer[] = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > (layerChecks || chapters || book===138 || book===341 ? 16e6 : 2e6)) req.destroy();
      else chunks.push(c);
    });
    req.on('end', () => {
      res.end('ok');
      try {
        const envelope = JSON.parse(Buffer.concat(chunks).toString());
        if (envelope.error) throw Error(envelope.error);
        if (cycles&&typeof envelope.lessonProgress==='string') {
          console.log(envelope.lessonProgress);
          return;
        }
        const result = models ? envelope.reports : envelope;
        if (sustained && result.phase) {
          if (phases.shift() !== result.phase) throw Error('Unexpected phase ' + result.phase);
          console.log('PHASE', result.phase);
          return;
        }
        if (sustained && phases.length) throw Error('Missing phase ' + phases[0]);
        if(book===138){
          fs.writeFileSync(path.join(path.dirname(output),'web138.gda'),Buffer.from(result.db,'base64'));
          delete result.db;
        }
        if (layerChecks) {
          fs.writeFileSync(path.join(path.dirname(output), 'web.gdan'), result.text);
          delete result.text;
        }
        fs.writeFileSync(output, JSON.stringify(result, null, 2));
        console.log(
          'PASS browser',
          sustained
            ? [result.frames, result.samples.length, result.visible, result.worker]
            : sql || chapters || classroom || plotSuite || ml || weights || spatial || ols || models || clusterScale
            ? Object.keys(result)
            : layerChecks || process.argv.includes('--box-lesson')
            ? Object.keys(result.records)
            : layers || capacity || fallback || project
            ? result
            : [Object.keys(result.records).length, result.adapter, result.architecture, result.browser]
        );
        complete();
      } catch (e) {
        complete(e);
      }
    });
    return;
  }
  // Match static assets by path, including the workbook's ?lang=zh query.
  const file = req.url === route ? '/index.html' : req.url?.split('?',1)[0]??'';
  if (!files.has(file)) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream');
  res.end(files.get(file));
});
const timeout = setTimeout(() => complete('Chrome WebGPU test timed out'), [50,54,87].includes(book) ? 240000 : 90000+cycles*40000);
server.listen(0, '127.0.0.1', () => {
  const url = 'http://127.0.0.1:' + (server.address() as import('node:net').AddressInfo).port + (sustained ? '/empty.html' : route);
  child = spawn(
    process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    [
      ...(process.env.GEODA_HEADLESS==='1' && !sustained ? ['--headless=new','--enable-unsafe-webgpu'] : []),
      ...(book===141?['--enable-features=WebMCP,WebMCPTesting','--enable-blink-features=WebMCP,WebMCPTesting']:[]),
      '--user-data-dir=' + profile,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-background-networking',
      ...(multi ? [] : ['--window-size=1470,960']),
      ...(multi ? ['--disable-popup-blocking'] : []),
      (process.env.GEODA_HEADLESS==='1' && !sustained ? '' : '--app=') + url,
    ],
    { stdio: ['ignore', 'ignore', 'inherit'] }
  );
  if (sustained) console.log('ROOTPID', child.pid);
  child.on('error', complete);
  child.on('exit', () => {
    if (!done) complete('Chrome exited before reporting');
  });
});
