import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import ts from 'typescript';
import {buildSync} from 'esbuild';
import {createRequire} from 'node:module';
import {checkTypeScript} from '../../tools/check-typescript.mts';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import scenarios from './scenarios.json' with {type:'json'};
import {scenarioName} from './scenario-name.mts';

test('Application modules and integration scenarios have descriptive filenames', () => {
  const apps = path.resolve(import.meta.dirname, '../../apps');
  const files = fs.readdirSync(apps, {recursive:true, encoding:'utf8'});
  assert.deepEqual(files.filter(file => /\d\.(?:[cm]?tsx?|json|wgsl)$/.test(file)), []);

  const entries = new Set(fs.readdirSync(path.join(import.meta.dirname, 'scenarios')));
  const names = new Set(Object.values(scenarios));
  assert.equal(names.size, Object.keys(scenarios).length, 'Duplicate scenario name');
  for (const file of entries) {
    const name = file.replace(/(?:\.desktop)?\.cjs$|\.web\.ts$/, '');
    assert.ok(names.has(name), 'Unregistered scenario file '+file);
  }
  for (const id of Object.keys(scenarios).map(Number)) {
    const name = scenarioName(id);
    assert.match(name, /^[a-z][a-z0-9-]*[a-z]$/);
    // Later desktop scenarios use the common project controls driver.
    if (id <= 143) assert.ok(entries.has(name+'.desktop.cjs'), name);
    if (id === 381) assert.ok(entries.has(name+'.cjs'), name);
    else assert.ok(entries.has(name+'.web.ts'), name);
  }
  assert.throws(() => scenarioName(-1), /Unknown integration scenario/);
});

test('Application declarations and scenario drivers use descriptive names', () => {
  const root = path.resolve(import.meta.dirname, '../..');
  const violations: string[] = [];
  // These suffixes describe encodings, widths, counts or data, independent of the development sequence.
  const meaningful = new Set(['base64','u16','u32','put16','put32','seed32','reaches95','n00','n01','n10','n11']);
  for (const dir of ['apps', 'tests/integration']) {
    const files = ts.sys.readDirectory(path.join(root, dir), ['.ts','.tsx','.mts','.cjs','.mjs']);
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      const source = ts.createSourceFile(file, content, ts.ScriptTarget.Latest, true);
      function visit(node: ts.Node) {
        if (ts.isFunctionDeclaration(node) || ts.isMethodDeclaration(node) || ts.isClassDeclaration(node) ||
            ts.isTypeAliasDeclaration(node) || ts.isInterfaceDeclaration(node) || ts.isVariableDeclaration(node) ||
            ts.isParameter(node) || ts.isBindingElement(node)) {
          const name = node.name;
          if (name && ts.isIdentifier(name)) {
            const numbered = dir === 'apps' ? /[a-z_]\d{2,3}$/i : /^(?:visit|drive|inspect|exercise|activity)\w*\d+$/;
            if ((numbered.test(name.text) || /^arg\d+$/.test(name.text)) && !meaningful.has(name.text)) {
              const {line} = source.getLineAndCharacterOfPosition(name.getStart(source));
              violations.push(path.relative(root, file) + ':' + (line + 1) + ' ' + name.text);
            }
          }
        }
        ts.forEachChild(node, visit);
      }
      visit(source);
    }
  }
  assert.deepEqual(violations, []);
});

const require=createRequire(import.meta.url);
type WorkerEvent={data:Record<string,unknown>};
type WorkerEntry={exports:{connect():Promise<{
  command(value:object):Promise<{selected:number[]} | null>;
  open(files:unknown[]):Promise<unknown>;restore():Promise<{selected:Uint32Array}>;
  workerInfo():{restarts:number};
}>}};
function workerEntry(){return {exports:{}} as WorkerEntry}

test('Pooled rates mount before the first model has been calculated', () => {
  const bundle = buildSync({
    entryPoints: ['apps/shared/PooledRateComparison.tsx'], bundle: true, write: false,
    platform: 'node', format: 'cjs', packages: 'external',
    loader: {'.wgsl':'text', '.png':'dataurl'},
  });
  const entry = {exports:{}} as {exports:{PooledRates:unknown}};
  new Function('module', 'require', bundle.outputFiles[0]!.text)(entry, require);
  const {createElement} = require('react');
  const {renderToStaticMarkup} = require('react-dom/server');
  const html = renderToStaticMarkup(createElement(entry.exports.PooledRates, {
    data: {columns: {events:[1], population:[10]}},
  }));
  assert.match(html, /Compare rates across regional boundaries/);
});

test('Classic source worker returns a transferable result without a module loader', async () => {
  const bundle = buildSync({
    entryPoints: ['apps/shared/source-request-worker.ts'], bundle:true, write:false,
  });
  const messages: [{result:{rows:number;bytes:Uint8Array}},ArrayBuffer[]][] = [];
  const self = {postMessage: (...args:typeof messages[number]) => messages.push(args),
    onmessage:(_event:WorkerEvent)=>{throw Error('Missing worker handler')}};
  const payload = JSON.stringify({type:'FeatureCollection', features:[
    {type:'Feature', geometry:{type:'Point', coordinates:[0,0]}, properties:{id:1}},
  ]});
  vm.runInNewContext(bundle.outputFiles[0]!.text, {
    self, URL, TextDecoder, fetch: async () => new Response(payload),
  });
  await self.onmessage({data:{action:'geojson', address:'https://textbook.example/input'}});
  assert.equal(messages.length, 1);
  const [{result}, transfers] = messages[0]!;
  assert.equal(result.rows, 1);
  assert.equal(new TextDecoder().decode(result.bytes), payload);
  assert.deepEqual(Array.from(transfers), [result.bytes.buffer]);
});

test('Strict coverage rejects weakened compiler options and unchecked sources', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'geoda-typecheck-'));
  t.after(() => fs.rmSync(root, {recursive:true, force:true}));
  fs.mkdirSync(path.join(root, 'apps'));
  const write = (name:string, contents:string) => fs.writeFileSync(path.join(root, name), contents);
  function check(options = {}, include = ['apps/**/*']) {
    write('tsconfig.json', JSON.stringify({compilerOptions:{strict:true, ...options}, include}));
    return checkTypeScript(root);
  }
  write('apps/view.tsx', 'export const view = 1;');
  write('apps/data.ts', 'export const data = 1;');
  assert.equal(check(), 2);
  for (const flag of ['strict', 'noImplicitAny', 'strictNullChecks', 'strictFunctionTypes', 'useUnknownInCatchVariables'])
    assert.throws(() => check({[flag]:false}), new RegExp('Disabled options: ' + flag));
  assert.throws(() => check({allowJs:true}), /TypeScript-only inputs/);
  assert.throws(() => check({noCheck:true}), /Disabled options: type checking/);
  assert.throws(() => check({}, ['apps/data.ts']), /view\.tsx/);
  write('apps/data.ts', 'export const any = "any"; // any');
  assert.equal(check(), 2);
  for (const bad of ['type Items = Array<any>', 'const f = (x: any) => x', 'const x = 0 as any', 'type Row = { [key:string]: any }']) {
    write('apps/data.ts', bad);
    assert.throws(() => check(), /Explicit any types at\napps[\\/]data\.ts:1:/);
  }
  for (const bad of [
    'export const data = JSON.parse("null")',
    'export async function load() { return JSON.parse("null"); }',
    'export function read(value = JSON.parse("null")) { return String(value); }',
  ]) {
    write('apps/data.ts', bad);
    assert.throws(() => check(), /Inferred any in application exports/);
  }
  write('apps/data.ts', 'export const data = 1;');
  fs.mkdirSync(path.join(root, 'apps/shared'));
  for (const name of ['ModelResult','LegacyRecord']) {
    write('apps/shared/types.ts', `export interface ${name} { [field: string]: any }`);
    assert.throws(() => check(), /Explicit any types at/);
  }
  write('apps/view.tsx', '// @ts-nocheck\nexport const view = 1;');
  assert.throws(() => check(), /File-level type checking disabled/);
  write('apps/view.tsx', 'export const view = 1;');
  fs.unlinkSync(path.join(root, 'apps/shared/types.ts'));
  fs.mkdirSync(path.join(root, 'tools'));
  for (const extension of ['cjs','mjs']) {
    const legacy = 'apps/legacy.' + extension;
    write(legacy, 'const legacy = 1;');
    assert.throws(() => check(), /Use strict TypeScript/);
    fs.unlinkSync(path.join(root, legacy));
  }
  write('tools/task.mts', 'export const x = 1');
  assert.throws(() => check({}, ['apps/**/*']), /task.mts/);
  fs.unlinkSync(path.join(root, 'tools/task.mts'));
  write('apps/legacy.jsx', 'export const legacy = 1;');
  assert.throws(() => check(), /legacy\.jsx/);
});

test('Worker accepts null for begin and dropped previews but requires study data', async () => {
  const bundle = buildSync({
    entryPoints:['apps/web/client.ts'], bundle:true, write:false, format:'cjs',
  });
  const entry = workerEntry();
  let worker!:FakeWorker;
  class FakeWorker {
    job!:{id:number};
    onmessage!:(event:WorkerEvent)=>void;
    constructor() { worker = this; }
    postMessage(job:{id:number}) { this.job = job; }
    reply(result:unknown) { this.onmessage({data:{id:this.job.id, result}}); }
  }
  new Function('module', 'Worker', bundle.outputFiles[0]!.text)(entry, FakeWorker);
  const connecting = entry.exports.connect();
  worker.onmessage({data:{ready:{dedicated:true, wasm:true}}});
  const client = await connecting;
  const begin = client.command({op:'begin', mode:'replace'});
  worker.reply(null);
  assert.equal(await begin, null);
  const preview = client.command({op:'preview'});
  const queued = client.command({op:'preview'});
  const finish = client.command({op:'finish'});
  assert.equal(await queued, null);
  worker.reply({epoch:'1'});
  assert.equal(await preview, null);
  worker.reply({epoch:'1', selected:[2]});
  assert.deepEqual((await finish)?.selected, [2]);
  const missing = client.command({op:'study'});
  worker.reply(null);
  await assert.rejects(missing, /Missing worker reply for study/);
});

test('Worker recovery checks the layer stack and replays the last selection', async () => {
  const bundle = buildSync({
    entryPoints:['apps/web/client.ts'], bundle:true, write:false, format:'cjs',
  });
  const entry = workerEntry();
  const project = {layers:[{visible:true, opacity:1}], camera:[0,0,1], background:true};
  const scene = {rowCount:2, keys:['a','b'], theme:{}, project};
  let replayLayers:typeof project.layers = [];
  const workers:FakeWorker[] = [];
  class FakeWorker {
    terminated=false;
    onmessage!:(event:WorkerEvent)=>void;
    constructor() {
      workers.push(this);
      queueMicrotask(() => this.onmessage({data:{ready:{dedicated:true, wasm:true}}}));
    }
    terminate() { this.terminated = true; }
    postMessage({id, message}:{id:number;message:{op:string;slots?:Uint32Array}}) {
      const result:Record<string,unknown> = {epoch:'1'};
      switch (message.op) {
        case 'open':
          result.scene = workers.length === 1 ? scene : {...scene, project:{...project, layers:replayLayers}};
          result.selected = Uint32Array.of(1);
          break;
        case 'theme': result.scene = {...scene}; break;
        case 'layer': result.project = project; break;
        case 'recover': result.selected = message.slots; break;
        default: throw Error('Unexpected operation ' + message.op);
      }
      queueMicrotask(() => this.onmessage({data:{id, result}}));
    }
  }
  new Function('module', 'Worker', bundle.outputFiles[0]!.text)(entry, FakeWorker);
  const client = await entry.exports.connect();
  await client.open([]);
  await assert.rejects(client.restore(), /source layers changed/);
  assert.equal(workers[1]!.terminated, true);
  replayLayers = project.layers;
  const restored = await client.restore();
  assert.deepEqual(Array.from(restored.selected), [1]);
  assert.equal(client.workerInfo().restarts, 2);
});
