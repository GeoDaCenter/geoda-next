// Vol. 2 Chapter 5. Native example, Wasm and React static markup. No GUI.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {join}=require('node:path');
const {execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const {buildSync}=require('esbuild');
const {createElement:h}=require('react');
const {renderToStaticMarkup:html}=require('react-dom/server');
const ref=require('../reference/hierarchy18-legacy.json');
const src='assets/demo/ChicagoCCA.geojson';
const geo=fs.readFileSync(src);
const features=JSON.parse(geo).features;
assert.equal(features.length,77);
assert.equal(ref.sha256,createHash('sha256').update(geo).digest('hex'));
assert.equal(Object.keys(ref.cases).length,7);
const specs=Object.fromEntries(Object.keys(ref.cases).map(key=>{
  const [linkage,distance]=key.split('-');
  return [key,{model:'ward',k:2,x:ref.fields,options:{linkage,distance,transform:'zscore',order:'size'}}];
}));
const tmp=fs.mkdtempSync(join(require('node:os').tmpdir(),'hierarchy18-'));
const recipe=join(tmp,'recipe.json');
fs.writeFileSync(recipe,JSON.stringify(specs));
let native;
try{
  native=JSON.parse(execFileSync('target/release/examples/study',[src,recipe],{maxBuffer:10*1024*1024}));
}finally{
  fs.unlinkSync(recipe);fs.rmdirSync(tmp);
}
const wasm=fs.readFileSync('target/wasm32-unknown-unknown/release/geoda_plot_core.wasm');
const w=new WebAssembly.Instance(new WebAssembly.Module(wasm)).exports;
function send(cmd,body=Buffer.alloc(0)){
  const header=Buffer.from(JSON.stringify(cmd));
  const ptr=w.prepare_command(header.length+body.length);
  assert(ptr);
  new Uint8Array(w.memory.buffer).set(Buffer.concat([header,body]),ptr);
  const offset=w.dispatch(header.length);
  const response=JSON.parse(Buffer.from(w.memory.buffer,offset,w.reply_len()));
  assert(!response.error,response.error);
  return response;
}
const init=send({op:'open',name:'ChicagoCCA',format:'geojson',sizes:[geo.length,0,0,0]},geo);
const {epoch,rev}=init;
const data=send({op:'study',epoch,spec:{model:'data',geometry:true}}).result;
const component={};
const {outputFiles}=buildSync({
  stdin:{contents:"export * from './apps/shared/Models.tsx';export * from './apps/shared/HierarchicalClustering.tsx';export * from './apps/shared/ward-tree.ts';",resolveDir:process.cwd()},
  platform:'node',bundle:true,format:'cjs',write:false,external:['react']
});
require('node:vm').runInNewContext(outputFiles[0].text,{module:component,require});
const {Models,communityFields,ClusterView,HierarchySettings,wardTree,cutPosition,cutFromPosition,recut,leafSlots,saveMembership,SaveHierarchy}=component.exports;
assert.deepEqual([...communityFields],ref.fields);
const settings=html(h(Models,{kind:'ward',selected:[],data}));
for (const label of ['Hierarchical Clustering Settings','Single-linkage','Average-linkage','Complete-linkage','Ward’s-linkage','Distance Function','Transformation','Number of Clusters'])assert(settings.includes(label),label);
// Check the actual toggle controls, including the order used for the model.
const checked=[...settings.matchAll(/<input [^>]*data-candidate=""[^>]*checked=""[^>]*>/g)]
  .map(([tag])=>[Number(tag.match(/data-variable="(\d+)"/)[1]),tag.match(/value="([^"]+)"/)[1]]);
assert.deepEqual(checked.sort(([i],[j])=>i-j),ref.fields.map((f,i)=>[i,f]));
assert.match(settings,/id="hierarchy-distance"[^>]*disabled/);
const check=(a,b)=>assert(Math.abs(a-b)<1e-9,a+' vs '+b);
const report={source:'https://lanselin.github.io/introbook_vol2/implementation-3.html',
  sha256:ref.sha256,revision:ref.revision,fields:ref.fields,rows:77,cases:{},cuts:0,mergeChecks:0};
for(const [key,spec] of Object.entries(specs)){
  const {result:r}=send({op:'study',epoch,spec});
  assert.deepEqual(r,native[key],key+' Native / Wasm');
  assert.equal(r.merges.length,76);
  assert.equal(r.cuts.length,19);
  const control=html(h(HierarchySettings,{options:spec.options}));
  assert.equal(/id="hierarchy-distance"[^>]*disabled/.test(control),spec.options.linkage==='ward');
  const want=ref.cases[key];
  for(const [i,[u,v,d]] of r.merges.entries()){
    const [a,b,h]=want.merges[i];
    assert.deepEqual([u,v],[a,b]);
    check(Math.sqrt(d),h);
    report.mergeChecks++;
  }
  for(let k=2;k<=20;k++){
    assert.equal(cutFromPosition(r,cutPosition(r.merges,r.n,k)),k);
    const recutResult=recut({config:spec,result:r},k);
    assert.equal(recutResult.config.k,k);
    const cut=recutResult.result;
    assert.equal(cut.k,k);
    // Independently merge leaf sets from the original GeoDa tree.
    const members=Array.from({length:r.n},(_,i)=>[i]);
    for(const [a,b] of want.merges.slice(0,r.n-k)){
      members.push([...members[a],...members[b]]);
      members[a]=members[b]=null;
    }
    const groups=members.filter(Boolean).sort((a,b)=>b.length-a.length || Math.min(...a)-Math.min(...b));
    assert.deepEqual(cut.sizes,groups.map(g=>g.length));
    groups.forEach((ids,i)=>{
      for(const j of ids)assert.equal(cut.labels[j],i+1);
      ref.fields.forEach((c,d)=>check(cut.centers[i][d],ids.reduce((s,j)=>s+features[j].properties[c],0)/ids.length));
    });
    assert.equal(cut.labels.length,77);
    check(cut.total,760);
    check(cut.within+cut.between,760);
    report.cuts++;
  }
  const at5=recut({config:spec,result:r},5).result;
  assert.deepEqual(at5.labels,want.labels);
  check(at5.ratio,want.ratio);
  check(at5.within,want.within);
  report.cases[key]={ratio:at5.ratio,total:at5.total,within:at5.within,between:at5.between,sizes:at5.sizes};
}
const ward=native['ward-euclidean'];
const r=recut({config:specs['ward-euclidean'],result:ward},5).result;
assert.deepEqual(r.labels,data.columns.CLhc5);
assert.deepEqual(r.sizes,[21,15,15,13,13]);
assert.equal(+r.within.toFixed(3),270.493);
assert.equal(+r.between.toFixed(3),489.507);
assert.equal(+r.ratio.toFixed(6),.644089);
assert.equal(+report.cases['complete-euclidean'].ratio.toFixed(6),.600629);
assert.deepEqual(report.cases['single-euclidean'].sizes,[73,1,1,1,1]);
assert.deepEqual(report.cases['average-euclidean'].sizes,[30,27,18,1,1]);
// Preserve discrepancies with §5.4.3 and §5.4.5 instead of relaxing precision.
report.textbookDiscrepancies=['single','average'].map((method,i)=>{
  const actual=report.cases[method+'-euclidean'].ratio;
  const printed=[.120291,.522972][i];
  assert.equal(+actual.toFixed(6),[.120391,.522971][i]);
  return {method,printed,actual};
});
const tree=wardTree(r);
const height=77*5.5;
const rect=[450,10-1,495,10+height*9/76+.1];
const slots=Array.from(leafSlots(tree,rect,height)).sort((a,b)=>a-b);
assert.equal(slots.length,10);
assert.deepEqual(slots,Array.from(tree.order).slice(0,10).sort((a,b)=>a-b));
const selected=new Set(slots);
const view=html(h(ClusterView,{data,result:r,selected,onCut:()=>{}}));
assert.equal((view.match(/data-leaf=/g)||[]).length,77);
assert(view.includes('data-cut="5"'));
// Selected leaves use a fill and selected polygons keep their cluster fill
// with an orange outline. Both sets must refer to the same source slots.
for(const pattern of [/<rect [^>]*data-leaf=[^>]*fill="#ff681d"[^>]*>/g, /<path [^>]*stroke="#ff681d"[^>]*data-slot=[^>]*>/g]){
  const highlighted=(view.match(pattern)||[]).map(tag=>Number(tag.match(/data-slot="(\d+)"/)[1]));
  assert.deepEqual(highlighted.sort((a,b)=>a-b),slots);
}
const save=html(h(SaveHierarchy,{data,result:r}));
assert(save.includes('CLward') && save.includes('Save / Show Map'));
const brush=send({op:'brush',epoch,brush:{owner:2,base:rev,phase:'select',mode:'replace',slots}});
assert.equal(brush.selectedCount,10);
const {keys,fields}=saveMembership(data.keys,r,'CLward');
const saved=send({op:'applydata',epoch,edit:{keys,fields}});
assert.equal(saved.selectedCount,10);
assert.deepEqual([...new Uint32Array(w.memory.buffer,w.selected_slots_ptr(),w.selected_slots_len())],slots);
const table=send({op:'study',epoch:saved.epoch,spec:{model:'data'}}).result;
assert.deepEqual(table.columns.CLward,table.columns.CLhc5);
assert.equal(report.cuts,133);
assert.equal(report.mergeChecks,532);
Object.assign(report,{selectedSlots:slots,passed:true,host:'native, Wasm, React static markup',nativeWasmIdentical:true,legacyTrees:7,saved:'CLward'});
if(process.argv[2])fs.writeFileSync(join(process.argv[2],'hierarchy18.json'),JSON.stringify(report,null,2)+'\n');
console.log('PASS 77 Chicago areas, 7 GeoDa / SciPy dendrograms, 532 merges and 133 cuts, native/Wasm, linked React leaves and table. Two printed ratios differ.');
