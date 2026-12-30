// Vol. 2 §§6.3.1–4. Native and browser engine commands, no GUI processes.
const assert=require('node:assert/strict');
const {join}=require('node:path');
const {writeFileSync}=require('node:fs');
const {exercise,ref,features}=require('./chicago-sdoh.cjs');
const {buildSync}=require('esbuild');
const {createElement:h}=require('react');
const {renderToStaticMarkup:html}=require('react-dom/server');
const component={};
const {outputFiles}=buildSync({
  stdin:{contents:"export * from './apps/shared/Models.tsx';export * from './apps/shared/HierarchicalClustering.tsx';export * from './apps/shared/PartitionClustering.tsx';",resolveDir:process.cwd()},
  platform:'node',bundle:true,format:'cjs',write:false,external:['react']
});
require('node:vm').runInNewContext(outputFiles[0].text,{module:component,require});
const {Models,PartitionSummary,sdohFields,partitionDefaults,moveCluster,saveMembership,populationFloor}=component.exports;
assert.deepEqual([...sdohFields],ref.fields);
const specs={pca:{model:'cluster_tool',method:'pca',x:ref.fields,options:{solver:'SVD',transform:'z'}}};
for(const [name,c] of Object.entries(ref.cases)){
  if(c.noSolution)continue;
  specs[name]={model:'kmeans',k:c.k,seed:c.seed,x:ref.fields,options:{...partitionDefaults(true),starts:c.starts,
    elbow:name==='default',bound:c.bound,boundField:c.bound?'Pop2014':''}};
}
specs.random={...specs.alt,options:{...specs.alt.options,init:'random',transform:'mad',distance:'manhattan'}};
const {native,epoch,rev,send,data,w}=exercise(specs);
const report={source:'https://lanselin.github.io/introbook_vol2/implementation-4.html',sha256:ref.sha256,revision:ref.revision,
  fields:ref.fields,rows:791,cases:{}};
const close=(a,b,eps=1e-8)=>assert(Math.abs(a-b)<eps,a+' vs '+b);
for(const [name,spec] of Object.entries(specs)){
 const {result:r}=send({op:'study',epoch,spec});
 assert.deepEqual(r,native[name],name+' Native / Wasm');
 if(name==='pca'){
    const {kaiser,proportion,cumulative}=r.pca;
    assert.equal(kaiser,4);
    assert.deepEqual(proportion.slice(0,4).map(v=>+(100*v).toFixed(1)),[44.3,17.7,8.6,6.7]);
    assert.equal(+(cumulative[3]*100).toFixed(1),77.4);
    proportion.forEach((v,i)=>close(v,ref.proportion[i]));
    report.pca={kaiser,proportion:proportion.slice(0,4),cumulative:cumulative[3]};
    continue;
 }
 assert.equal(r.labels.length,791);
 assert.equal(r.sizes.reduce((s,v)=>s+v,0),791);
 assert.equal(r.k,spec.k);
 assert.equal(r.proportion.length,4);
 r.proportion.forEach((v,i)=>close(v,native.pca.pca.proportion[i]));
 const c=ref.cases[name];
 if(c){
    assert.deepEqual(r.labels,c.labels);
    close(r.total,3160);close(r.within,c.within);close(r.ratio,c.ratio);
    if(c.bound){
      assert.deepEqual(r.boundSums,c.populations);
      assert(r.boundSums.every(v=>v>=c.bound));
      assert.equal(r.accepted,8);
    }
 }
 // Compute centers independently from raw principal coordinates.
 const scores=native.pca.coordinates.map((p,i)=>[...p,...native.pca.pca.remaining.slice(0,2).map(v=>v[i])]);
 r.centers.forEach((center,index)=>{
    const members=scores.filter((_,i)=>r.labels[i]===index+1);
    assert.equal(members.length,r.sizes[index]);
    center.forEach((v,c)=>close(v,members.reduce((s,p)=>s+p[c],0)/members.length));
 });
 report.cases[name]={sizes:r.sizes,within:r.within,total:r.total,ratio:r.ratio,accepted:r.accepted,
   bestSeed:r.bestSeed,cppEqualLabels:!!c,boundSums:r.boundSums};
}
const r=native.default;
close(r.within,995.227,.001);
assert.equal(+r.ratio.toFixed(3),.685);
assert.equal(+native.bound.ratio.toFixed(6),.681806);
assert.equal(+native.k15.ratio.toFixed(3),.786);
assert.equal(r.elbow.length,20);
close(r.elbow[0].within,3160);close(r.elbow[7].within,r.within);close(r.elbow[14].ratio,native.k15.ratio);
const min=populationFloor(data.columns.Pop2014);
assert.equal(Math.floor(min),271050);
assert.equal(populationFloor([822846]),82284.6);
const high={...specs.bound,options:{...specs.bound.options,bound:min}};
assert.throws(()=>send({op:'study',epoch,spec:high}),/minimum bound/);
const panel=html(h(Models,{kind:'kmeans',data,selected:[]}));
for(const label of ['First principal components','Initialization Method','Initialization Re-runs','Maximum Iterations','Minimum Bound','Elbow plot'])assert(panel.includes(label),label);
assert.match(panel,/id="model-k"[^>]*value=""/);
const plots=html(h(PartitionSummary,{result:r,dot:()=> 'blue',selected:new Set()}));
assert.equal((plots.match(/data-center-id=/g)||[]).length,8);
assert.equal((plots.match(/data-elbow=/g)||[]).length,2);
assert(plots.includes('77.4%'));
const moved=moveCluster(r,0,2);
assert.equal(moved.sizes[2],r.sizes[0]);
assert.deepEqual(moved.centers[2],r.centers[0]);
const restored=moveCluster(moved,2,0);
assert.equal(JSON.stringify(restored.labels),JSON.stringify(r.labels));
const slots=r.labels.flatMap((v,i)=>v===1?[i]:[]);
assert.equal(slots.length,154);
send({op:'brush',epoch,brush:{owner:6,base:rev,phase:'select',mode:'replace',slots}});
const {keys,fields}=saveMembership(data.keys,r,'CLkm');
const saved=send({op:'applydata',epoch,edit:{keys,fields}});
assert.equal(saved.selectedCount,154);
assert.deepEqual([...new Uint32Array(w.memory.buffer,w.selected_slots_ptr(),w.selected_slots_len())],slots);
assert.deepEqual(send({op:'study',epoch:saved.epoch,spec:{model:'data'}}).result.columns.CLkm,r.labels);
Object.assign(report,{passed:true,selected:slots.length,saved:'CLkm',elbow:r.elbow,nativeWasmIdentical:true,
  reportedWSS:995.227,populationFloorRejected:min,host:'native, Wasm, React static markup',
  boundary:'Original C++ parity applies to 4 KMeans++ cases. Random initialization checked between hosts only.'});
if(process.argv[2])writeFileSync(join(process.argv[2],'partition18.json'),JSON.stringify(report,null,2)+'\n');
console.log('PASS 791 SDOH tracts, 16 variables, 4 components, 4 exact GeoDa partitions, bound and rejection, K = 1–20, React controls and saved keys.');
