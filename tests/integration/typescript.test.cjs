const {test} = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const {buildSync} = require('esbuild');

test('Pooled rates mount before the first model has been calculated', () => {
  const bundle = buildSync({
    entryPoints: ['apps/shared/Pooled131.tsx'], bundle: true, write: false,
    platform: 'node', format: 'cjs', packages: 'external',
    loader: {'.wgsl':'text', '.png':'dataurl'},
  });
  const entry = {exports:{}};
  new Function('module', 'require', bundle.outputFiles[0].text)(entry, require);
  const {createElement} = require('react');
  const {renderToStaticMarkup} = require('react-dom/server');
  const html = renderToStaticMarkup(createElement(entry.exports.Pooled131, {
    data: {columns: {events:[1], population:[10]}},
  }));
  assert.match(html, /Compare rates across regional boundaries/);
});

test('Classic source worker returns a transferable result without a module loader', async () => {
  const bundle = buildSync({
    entryPoints: ['apps/shared/request53-worker.ts'], bundle:true, write:false,
  });
  const messages = [];
  const self = {postMessage: (...args) => messages.push(args)};
  const payload = JSON.stringify({type:'FeatureCollection', features:[
    {type:'Feature', geometry:{type:'Point', coordinates:[0,0]}, properties:{id:1}},
  ]});
  vm.runInNewContext(bundle.outputFiles[0].text, {
    self, URL, TextDecoder, fetch: async () => new Response(payload),
  });
  await self.onmessage({data:{action:'geojson', address:'https://textbook.example/input'}});
  assert.equal(messages.length, 1);
  const [[{result}, transfers]] = messages;
  assert.equal(result.rows, 1);
  assert.equal(new TextDecoder().decode(result.bytes), payload);
  assert.deepEqual(Array.from(transfers), [result.bytes.buffer]);
});

test('Strict coverage rejects weakened compiler options and unchecked sources', t => {
  const {checkTypeScript} = require('../../tools/check-typescript.cjs');
  const fs = require('node:fs');
  const path = require('node:path');
  const root = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'geoda-typecheck-'));
  t.after(() => fs.rmSync(root, {recursive:true, force:true}));
  fs.mkdirSync(path.join(root, 'apps'));
  const write = (name, contents) => fs.writeFileSync(path.join(root, name), contents);
  function check(options = {}, include = ['apps/**/*']) {
    write('tsconfig.json', JSON.stringify({compilerOptions:{strict:true, ...options}, include}));
    return checkTypeScript(root);
  }
  write('apps/view.tsx', 'export const view = 1;');
  write('apps/data.ts', 'export const data = 1;');
  assert.equal(check(), 2);
  for (const flag of ['strict', 'noImplicitAny', 'strictNullChecks', 'strictFunctionTypes', 'useUnknownInCatchVariables'])
    assert.throws(() => check({[flag]:false}), new RegExp('Disabled options: ' + flag));
  assert.throws(() => check({noCheck:true}), /Disabled options: type checking/);
  assert.throws(() => check({}, ['apps/data.ts']), /view\.tsx/);
  write('apps/view.tsx', '// @ts-nocheck\nexport const view = 1;');
  assert.throws(() => check(), /File-level type checking disabled/);
  write('apps/legacy.jsx', 'export const legacy = 1;');
  assert.throws(() => check(), /legacy\.jsx/);
});

test('Worker accepts null for begin and dropped previews but requires study data', async () => {
  const bundle = buildSync({
    entryPoints:['apps/web/client.ts'], bundle:true, write:false, format:'cjs',
  });
  const entry = {exports:{}};
  let worker;
  class FakeWorker {
    constructor() { worker = this; }
    postMessage(job) { this.job = job; }
    reply(result) { this.onmessage({data:{id:this.job.id, result}}); }
  }
  new Function('module', 'Worker', bundle.outputFiles[0].text)(entry, FakeWorker);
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
  assert.deepEqual((await finish).selected, [2]);
  const missing = client.command({op:'study'});
  worker.reply(null);
  await assert.rejects(missing, /Missing worker reply for study/);
});
