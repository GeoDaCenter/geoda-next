// Vol. 2 Ch. 9, Ceará Zika. No windows or performance suite.
const assert=require('node:assert/strict');
const {join}=require('node:path');
const {readFileSync,writeFileSync}=require('node:fs');
const {createHash}=require('node:crypto');
const {exerciseData}=require('./clustering.cjs');
const ref=require('../reference/spatial21-legacy.json');
const {buildSync}=require('esbuild');
const {createElement:h}=require('react');
const {renderToStaticMarkup:html}=require('react-dom/server');
const component={};
const {outputFiles}=buildSync({
  stdin:{contents:['SpatialClustering','HierarchicalClustering'].map(n=>"export * from './apps/shared/"+n+".tsx';").join(''),resolveDir:process.cwd()},
  platform:'node',bundle:true,format:'cjs',write:false,external:['react']
});
require('node:vm').runInNewContext(outputFiles[0].text,{module:component,require});
const {SpatialClustering,RegionResults,cearaFields,saveMembership}=component.exports;
const src='assets/demo/Ceara.geojson',geo=readFileSync(src);
assert.equal(createHash('sha256').update(geo).digest('hex'),ref.sha256);
assert.deepEqual([...cearaFields],ref.fields);
const specs=Object.fromEntries([...Object.keys(ref.cases),'pam','ward','spectral','kmedians'].map(name=>{
 const o=ref.cases[name]?{mode:name,weight:.5}:{mode:'only',method:name,seed:name==='pam'?123456789:1};
 return [name,{model:'cluster_tool',method:'spatial21',x:o.mode==='only'?[]:ref.fields,options:o}];
}));
const {native,send,epoch,rev,w}=exerciseData(specs,'Ceara',src,geo);
const data=send({op:'study',epoch,spec:{model:'data',geometry:true}}).result;
assert.equal(data.keys.length,184);
const report={sources:['clustering-on-geographic-coordinates','including-geographical-coordinates-in-the-feature-set','spatialweightedcluster','constructingspatialcontiguous'].map(v=>'https://lanselin.github.io/introbook_vol2/'+v+'.html'),
  sha256:ref.sha256,revision:ref.revision,rows:184,epsg:32724,fields:ref.fields,cases:{}};
const close=(v,x,eps=1e-8)=>assert(Math.abs(v-x)<eps,v+' vs '+x);
function connectedParts(slots){
 const todo=new Set(slots);
 let components=0;
 while(todo.size){
   components++;
   const q=[todo.values().next().value];
   todo.delete(q[0]);
   while(q.length)for(const v of ref.adjacency[q.pop()])if(todo.delete(v))q.push(v);
 }
 return components;
}
let maxRelativeDifference=0;
for(const [name,spec] of Object.entries(specs)){
  const r=send({op:'study',epoch,spec}).result;
  const c=ref.cases[name];
  const nativeParts=native[name].statistics.within;
  r.statistics.within.forEach((v,i)=>{
     maxRelativeDifference=Math.max(maxRelativeDifference,Math.abs(v-nativeParts[i])/Math.max(1,Math.abs(v)));
  });
  // Unscaled projected coordinate SS is around 10^10 m². Allow 1e-14
  // relative difference only on these terms, never on labels or ratios.
  if(spec.options.mode==='only')r.statistics.within=nativeParts;
  else assert.deepEqual(r.statistics.within,nativeParts);
  assert.deepEqual(r,native[name],name);
  assert.equal(r.values.length,184);
  assert.equal(r.groups.length,12);
  const {components,sizes,betweenRatio}=r.metrics;
  r.groups.forEach(({slots},i)=>{
    assert.equal(connectedParts(slots),components[i]);
    assert.equal(slots.length,sizes[i]);
    slots.forEach(id=>assert.equal(r.values[id],i+1));
  });
  if(c){
    assert.deepEqual(r.values,c.labels);
    close(betweenRatio,c.ratio);
  }
  report.cases[name]={components,sizes,betweenRatio,cppEqualLabels:c?true:null};
}
assert(maxRelativeDifference<1e-14);
const {attributes,include,auto,manual,repair}=native;
for(const [r,value] of [[attributes,.682],[include,.618],[auto,.247],[repair,.285]])close(r.metrics.betweenRatio,value,.0005);
assert.equal(auto.spatial.weight,ref.autoWeight);
close(auto.spatial.weight,.890015,.0000005);
assert.equal(auto.spatial.applied,.89);
assert(auto.metrics.components.every(v=>v===1));
assert(repair.metrics.components.every(v=>v===1));
assert(!manual.metrics.components.every(v=>v===1));
assert.equal(attributes.statistics.fields.length,6);
assert.equal(include.statistics.fields.length,8);
assert.equal(auto.statistics.fields.length,6);
assert.deepEqual(repair.spatial.before.values,attributes.values);
const panel=html(h(SpatialClustering,{kind:'scmeans',data,selected:[]}));
for(const label of ['Number of Clusters','Use geometric centroids','Select Spatial Weights','Auto Weighting','Select Cluster Indicator'])assert(panel.includes(label),label);
const render=result=>html(h(RegionResults,{data,result,selected:[]}));
const markup=render(auto);
assert(markup.includes('0.890015'));
assert.equal((markup.match(/data-regional-group=/g)||[]).length,12);
assert.equal((markup.match(/data-slot=/g)||[]).length,184);
assert(render(repair).includes('Show original clusters'));
const slots=attributes.values.flatMap((v,i)=>v!==repair.values[i]?[i]:[]);
assert(slots.length>0);
send({op:'brush',epoch,brush:{owner:9,base:rev,phase:'select',mode:'replace',slots}});
const edit=(values,field)=>{
  const {keys,fields}=saveMembership(data.keys,{labels:values},field);
  return {keys,fields};
};
const saved=send({op:'applydata',epoch,edit:edit(attributes.values,'CLkm')});
assert.equal(saved.selectedCount,slots.length);
const replay=send({op:'study',epoch:saved.epoch,spec:{...specs.repair,options:{mode:'repair',indicator:'CLkm'}}}).result;
assert.deepEqual(replay.values,repair.values);
const again=send({op:'applydata',epoch:saved.epoch,edit:edit(replay.values,'CLSCkm')});
assert.deepEqual([...new Uint32Array(w.memory.buffer,w.selected_slots_ptr(),w.selected_slots_len())],slots);
assert.deepEqual(send({op:'study',epoch:again.epoch,spec:{model:'data'}}).result.columns.CLSCkm,repair.values);
Object.assign(report,{passed:true,selected:slots.length,saved:['CLkm','CLSCkm'],autoWeight:auto.spatial.weight,
  appliedWeight:auto.spatial.applied,trace:auto.spatial.trace,moves:repair.spatial.moves.length,
  maxRelativeWithinDifference:maxRelativeDifference,nativeWasmEqualLabels:true,host:'Native, Wasm, React static markup',
  printedCoordinates:{only:.941,ward:.937,pam:.933,spectral:.929},
  boundary:'Projected coordinate-only partitions use WGS 84 UTM zone 24S. Their fit ratios differ from the printed values. Six GeoDa comparisons cover K-Means and Make Spatial. GUI interaction not tested.'});
if(process.argv[2])writeFileSync(join(process.argv[2],'spatial21.json'),JSON.stringify(report,null,2)+'\n');
console.log('PASS Ceará 184, 10 partitions, 6 exact C++ results, Auto Weighting, Make Spatial, saved indicator and linked selection. Projected-only ratios differ from the printed example.');
