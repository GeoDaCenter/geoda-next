// Vol. II §7.3.2. Compare every medoid and membership with GeoDa's pam.cpp.
const assert=require('node:assert/strict');
const {join}=require('node:path');
const {writeFileSync}=require('node:fs');
const {exercise,ref}=require('./chicago-sdoh.cjs');
const old=require('../reference/sampling23-legacy.json');
const {buildSync}=require('esbuild');
const {createElement:h}=require('react');
const {renderToStaticMarkup:html}=require('react-dom/server');
const component={};
const {outputFiles}=buildSync({
  stdin:{contents:['MedoidClustering','HierarchicalClustering'].map(n=>"export * from './apps/shared/"+n+".tsx';").join(''),resolveDir:process.cwd()},
  platform:'node',bundle:true,format:'cjs',write:false,external:['react']
});
require('node:vm').runInNewContext(outputFiles[0].text,{module:component,require});
const {PamSettings,PamSummary,pamInput,pamDefaults,samplingDefaults,saveMembership}=component.exports;
assert.equal(ref.sha256,old.sha256);
const base={k:8,iterations:100,transform:'zscore',distance:'manhattan',fastSwap:'on'};
const specs={};
for(const [name,c] of Object.entries(old.cases)){
  const values={...pamDefaults(true),...samplingDefaults(c.options.method,791,8)};
  const options=pamInput(base,{...values,...c.options});
  if(name==='clara'||name==='clarans')assert.deepEqual(options,pamInput(base,values));
  assert.deepEqual({...options},{...base,centroid:3435,...c.options});
  const panel=html(h(PamSettings,{n:791,k:8,options:values}));
  assert.match(panel,/FastCLARA/);
  assert.match(panel,/Include Previous Medoids/);
  for(const pattern of [/<input [^>]*data-keep-medoids=[^>]*>/, /<select [^>]*aria-label="Initialization Method"[^>]*>/]){
    const control=panel.match(pattern);
    assert(control);
    assert.equal(control[0].includes('disabled'),c.options.method==='clarans');
  }
  specs[name]={model:'cluster_tool',method:'pam',x:[],options};
}
const {native,epoch,rev,send,data,w}=exercise(specs);
const report={sources:['https://lanselin.github.io/introbook_vol2/kmedoids.html#clara-parameters',
  'https://lanselin.github.io/introbook_vol2/kmedoids.html#clarans-parameters'],
  sha256:old.sha256,revision:old.revision,rows:791,cases:{}};
const close=(v,x)=>assert(Math.abs(v-x)<1e-8,v+' vs '+x);
for(const [name,spec] of Object.entries(specs)){
  const r=send({op:'study',epoch,spec}).result;
  assert.deepEqual(r,native[name],name);
  const c=old.cases[name];
  assert.deepEqual(r.medoids.slice().sort((a,b)=>a-b),c.medoids.slice().sort((a,b)=>a-b));
  assert.deepEqual(r.values.map(i=>r.medoids[i-1]),c.labels.map(i=>c.medoids[i]));
  assert.equal(r.sampling.scores.length,c.options.samples);
  close(Math.min(...r.sampling.scores),c.cppScore);
  close(r.metrics.cost,c.cost);
  close(r.distances.within,c.within);
  const summary=html(h(PamSummary,{data,result:r,selected:new Set()}));
  assert.equal((summary.match(/data-medoid-slot=/g)||[]).length,8);
  report.cases[name]={settings:c.options,medoids:r.medoids,sizes:r.metrics.sizes,cppSearchScore:c.cppScore,
    searchScore:Math.min(...r.sampling.scores),cost:r.metrics.cost,within:r.distances.within};
}
assert.equal(native.clara.sampling.sampleSize,112);
assert.equal(native.clarans.sampling.retries,20);
for(const patch of [{samples:0},{sampling:23},{sampling:792},{sampling:-1},{sampling:20.5}])
  assert.throws(()=>send({op:'study',epoch,spec:{...specs.clara,options:{...specs.clara.options,...patch}}}));
for(const patch of [{samples:101},{sampling:0},{sampling:1.1},{initialization:'lab'},{keepMedoids:true}])
  assert.throws(()=>send({op:'study',epoch,spec:{...specs.clarans,options:{...specs.clarans.options,...patch}}}));
const slots=native.clarans.groups[0].slots;
assert.equal(slots.length,131);
send({op:'brush',epoch,brush:{owner:23,base:rev,phase:'select',mode:'replace',slots}});
const fields=['clara','clarans'].flatMap(k=>saveMembership(data.keys,{labels:native[k].values},k).fields);
const saved=send({op:'applydata',epoch,edit:{keys:data.keys,fields}});
assert.equal(saved.selectedCount,131);
assert.deepEqual([...new Uint32Array(w.memory.buffer,w.selected_slots_ptr(),w.selected_slots_len())],slots);
const table=send({op:'study',epoch:saved.epoch,spec:{model:'data'}}).result.columns;
for(const k of ['clara','clarans'])assert.deepEqual(table[k],native[k].values);
Object.assign(report,{passed:true,nativeWasmIdentical:true,selected:131,cppMedoidSets:8,host:'Native, Wasm, React static markup',
  boundary:'C++ FastCLARANS omits the candidate’s own gain in search scores. Fit recomputed for all 791 observations. CLARA defaults follow KMeansDlg.cpp (10 samples, size 112).'});
if(process.argv[2])writeFileSync(join(process.argv[2],'sampling23.json'),JSON.stringify(report,null,2)+'\n');
console.log('PASS Chicago SDOH 791. Eight C++ medoid sets and nearest assignments, 10 invalid inputs, 131 linked rows.');
