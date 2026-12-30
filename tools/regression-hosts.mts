import type {CoreExports} from '../apps/shared/core-exports.ts';
type Spec={options:Record<string,unknown>;weights?:string;csr?:{indptr:number[];indices:number[];data:number[]}};
type Case={sample:string;spec:Spec};
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import * as NodeOs from 'node:os';
// Execute the standard recipes and optional large-grid cases through both production command boundaries.
const target = process.env.CARGO_TARGET_DIR || 'target';
const readCases=(file:string):Record<string,Case>=>JSON.parse(fs.readFileSync(file,'utf8')).cases;
const cases=readCases('tests/reference/spreg-regimes-and-panels.json');
for (const [k, v] of Object.entries(readCases('tests/reference/spreg-extended.json'))){
  assert(!Object.hasOwn(cases, k), 'Duplicate case ' + k);
  cases[k] = v;
}
const advancedCases=readCases('tests/reference/spreg-parity.json');
assert.equal(Object.keys(advancedCases).length,61);
for(const [key,v] of Object.entries(advancedCases)) cases['parity/'+key]=v;
for (const [suite, count] of [['simulation', 39], ['controls', 35], ['completion', 40], ['expansion', 44], ['defaults', 45], ['compatibility', 60], ['regional', 44], ['split', 71], ['inference', 98], ['reporting', 168], ['optimization', 90], ['contracts', 73], ['boundaries', 70]]) {
  const group = readCases('tests/reference/spreg-' + suite + '.json');
  assert.equal(Object.keys(group).length, count);
  for (const [key, v] of Object.entries(group)) cases[suite + '/' + key] = v;
}
const wasm = new WebAssembly.Instance(
  new WebAssembly.Module(fs.readFileSync(path.resolve(target, 'wasm32-unknown-unknown/release/geoda_plot_core.wasm')))
).exports as CoreExports;
function dispatch(cmd:object, payload:Buffer = Buffer.alloc(0)) {
  const header = Buffer.from(JSON.stringify(cmd));
  const base = wasm.prepare_command(header.length + payload.length);
  assert.ok(base);
  const view = new Uint8Array(wasm.memory.buffer);
  view.set(header, base);
  view.set(payload, base + header.length);
  const reply = wasm.dispatch(header.length);
  const parsed:{error?:string;result:unknown;epoch:string} = JSON.parse(Buffer.from(wasm.memory.buffer, reply, wasm.reply_len()).toString());
  assert.ok(!parsed.error, parsed.error);
  return parsed;
}
let maxAbsDiff = 0,
  checked = 0;
function compare(a:unknown, b:unknown) {
  if (typeof a === 'number') {
    assert.ok(typeof b==='number'&&Number.isFinite(a) && Number.isFinite(b));
    const d = Math.abs(a - b);
    maxAbsDiff = Math.max(maxAbsDiff, d);
    assert.ok(d <= 1e-9 * Math.max(1, Math.abs(a)), a + ' vs ' + b);
    ++checked;
  } else if (a && typeof a === 'object') {
    assert.equal(Array.isArray(a), Array.isArray(b));
    assert(b&&typeof b==='object');
    if (Array.isArray(a)&&Array.isArray(b)) assert.equal(b.length, a.length);
    else assert.deepEqual(Object.keys(a), Object.keys(b));
    for (const key of Object.keys(a)) compare(Reflect.get(a,key),Reflect.get(b,key));
  } else assert.equal(b, a);
}
const byCase:Record<string,number> = {};
const dir = fs.mkdtempSync(path.join(NodeOs.tmpdir(), 'regression-hosts-'));
const stress = path.join(dir,'stress.geojson');
// The CI job replays the self-contained fixtures without the Python generator.
const frozenOnly = process.argv.includes('--frozen-only');
if (!frozenOnly) {
  execFileSync(process.env.PY || 'python3', ['-B','-c', "import sys; sys.path.insert(0,'tests/reference'); from pathlib import Path; from regression_regimes_and_panels import large_panel; large_panel(Path(sys.argv[1]))", stress]);
  for (const model of ['panel_lag_fe','panel_error_fe','panel_error_pool','panel_gm_error_pool','panel_lag_re','panel_error_re','panel_gm_error_re','panel_gm_error_re_full']) {
    const spec = structuredClone(cases['panel/'+model]!.spec);
    if (model==='panel_gm_error_pool') spec.options.max_iter=50;
    cases['stress/'+model] = {spec, sample:'stress'};
  }
  cases['stress/panel_gm_error_re_full_queen'] = structuredClone(cases['stress/panel_gm_error_re_full']!);
  cases['stress/panel_gm_error_re_full_queen'].spec.weights = 'queen';
}
const large:Record<string,string> = {};
const source = process.env.GEODA_SPARSE_CASES;
if (source) {
  for (const kind of ['grid','long']) {
    const sample = 'large-'+kind;
    large[sample] = path.join(source,kind+'.geojson');
    const specs:Record<string,Spec> = JSON.parse(fs.readFileSync(path.join(source,kind+'.json'),'utf8'));
    for (const [name,spec] of Object.entries(specs)) cases[sample+'/'+name] = {sample,spec};
  }
}
for (const [sample, file] of Object.entries({...large,...(frozenOnly ? {} : {stress}),county:'assets/demo/CountyPanel.geojson',guerry:'assets/demo/Guerry.geojson',panel:'tests/reference/phase5-panel.geojson',grid:'tests/reference/phase5-grid.geojson'})) {
  const recipe = Object.fromEntries(Object.entries(cases).filter(([,v])=>v.sample===sample).map(([k,v])=>[k,v.spec]));
  const study = path.join(dir, sample+'.json');
  fs.writeFileSync(study,JSON.stringify(recipe));
  const native = JSON.parse(execFileSync(path.join(target,'release/examples',process.platform==='win32'?'study.exe':'study'),[file,study],{maxBuffer:16*1024*1024,encoding:'utf8'}));
  const data = fs.readFileSync(file);
  const {epoch} = dispatch({op:'open',name:sample,format:'geojson',sizes:[data.length,0,0,0]},data);
  for(const [name,spec] of Object.entries(recipe)) {
    const web = dispatch({op:'study',epoch,spec}).result;
    const before=checked;
    try {compare(native[name],web);}catch(e){console.error(name);throw e;}
    assert(checked > before, 'Missing numeric output for '+name);
    byCase[name] = checked-before;
  }
  if(sample==='grid'){
    // Exercise the active weights manager as well as the inline CSR route.
    const source=cases['completion/weighted_slx1']!.spec;
    const {indptr,indices,data:values}=source.csr!;
    let text='0 72 grid ogc_fid\n';
    for(let i=0;i<indptr.length-1;i++){
      for(let p=indptr[i]!;p<indptr[i+1]!;p++)text+=[i+1,indices[p]!+1,values[p]].join(' ')+'\n';
    }
    const ack=dispatch({op:'weights22',epoch,edit:{action:'create',name:'weighted',kind:'gwt',
      id:'__geoda_id',params:{text}}});
    for(const [key,s] of Object.entries(recipe)){
      if(!s.csr || JSON.stringify(s.csr)!==JSON.stringify(source.csr))continue;
      const {csr,...rest}=s;
      const result=dispatch({op:'study',epoch:ack.epoch??epoch,spec:{...rest,weights:'active'}}).result;
      const before=checked;
      compare(native[key],result);
      byCase[key]!+=checked-before;
    }
  }
  fs.unlinkSync(study);
}
if (!frozenOnly) fs.unlinkSync(stress);
fs.rmdirSync(dir);
assert.deepEqual(Object.keys(byCase).sort(), Object.keys(cases).sort());
assert.equal(Object.keys(byCase).length,1114 + (frozenOnly ? 0 : 9) + (source ? 11 : 0));
console.log(JSON.stringify({checked,maxAbsDiff,byCase},null,2));
