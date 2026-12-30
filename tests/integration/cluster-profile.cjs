// II §6.4. Compare fixed C++ cluster membership, linked conditional boxes,
// grouped SQL and polygon dissolution with no GUI or browser dependency.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {join}=require('node:path');
const {execFileSync}=require('node:child_process');
const {exercise,ref,features}=require('./chicago-sdoh.cjs');
const {groups}=require('../../apps/shared/aggregate.ts');
const {createEngine}=require('../../apps/sql/native.mts');
const {createTools}=require('../../apps/shared/data-tools.ts');
const {buildSync}=require('esbuild');
const out=process.argv[2];
assert(out,'Supply an output directory');
fs.mkdirSync(out,{recursive:true});
const bundle=buildSync({stdin:{resolveDir:process.cwd(),contents:
  "export {makeScene} from './apps/shared/Explore.tsx'; export {partitionDefaults,moveCluster} from './apps/shared/PartitionClustering.tsx';"},
  bundle:true,write:false,loader:{'.wgsl':'text'},platform:'node',format:'cjs'});
const mod={};
new Function('module','require',bundle.outputFiles[0].text)(mod,require);
const {makeScene,partitionDefaults,moveCluster}=mod.exports;
const x=ref.fields, source=ref.cases.default, options={solver:'SVD',transform:'z'};
const pca={model:'cluster_tool',method:'pca',x,options};
const km={model:'kmeans',x,k:source.k,seed:source.seed,options:partitionDefaults(true)};
const {native,epoch,send,data,w}=exercise({pca,km});
const scores=send({op:'applydata',epoch,edit:{components:['PC1'],x,options}});
const {result:fit}=send({op:'study',epoch:scores.epoch,spec:km});
assert.deepEqual(fit,native.km);
assert.deepEqual(fit.labels,source.labels);
// §6.3.3.1. Both groups have 89 rows. Match the printed ordering explicitly.
const ordered=moveCluster(fit,4,5);
const order=[1,2,3,4,6,5,7,8];
const expectedLabels=source.labels.map(label=>order[label-1]);
assert.deepEqual(ordered.labels,expectedLabels);
const keys=data.keys,fields=[{field:'CLkm',values:ordered.labels}];
const saved=send({op:'applydata',epoch:scores.epoch,edit:{keys,fields}});
const study=spec=>send({op:'study',spec,epoch:saved.epoch}).result;
const {columns}=study({model:'data'});
assert.deepEqual(columns.PC1,native.pca.coordinates.map(p=>p[0]));
assert.deepEqual(columns.CLkm,expectedLabels);
const recipe={model:'multivariate',method:'conditional',x:['PC1'],options:{
  facet:'box',horizontal:{field:'CLkm',method:'unique',k:5}}};
const result=study(recipe);
const gdan=join(out,'profile32.gdan'),params=join(out,'profile32-recipe.json');
fs.writeFileSync(gdan,send({epoch:saved.epoch,op:'save'}).text);
fs.writeFileSync(params,JSON.stringify({boxes:recipe}));
const replay=JSON.parse(execFileSync('target/release/examples/study',[gdan,params]));
assert.deepEqual(result,replay.boxes);
const median=a=>(a[(a.length-1)>>1]+a[a.length>>1])/2;
const close=(a,b)=>assert(Number.isFinite(a)&&Math.abs(a-b)<1e-12,[a,b]);
const expected=[];
const profile=result.panels.map(({slots,box},i)=>{
  const ids=expectedLabels.flatMap((v,j)=>v===i+1?[j]:[]);
  assert.deepEqual(slots,ids);
  const n=ids.length,sorted=ids.map(j=>columns.PC1[j]).sort((a,b)=>a-b);
  close(box.median,median(sorted));
  close(box.q1,median(sorted.slice(0,Math.ceil(n/2))));
  close(box.q3,median(sorted.slice(Math.floor(n/2))));
  close(box.mean,sorted.reduce((s,v)=>s+v,0)/n);
  close(box.mean,ordered.centers[i][0]);
  const population=ids.reduce((s,j)=>s+features[j].properties.Pop2014,0);
  assert.equal(population,source.populations[order[i]-1]);
  expected.push([i+1,n,population,ids.map(j=>keys[j]).sort()]);
  return {cluster:i+1,tracts:n,population,...box};
});
assert.equal(expected.length,8);
assert.deepEqual(profile.filter(p=>p.q1>0).map(p=>p.cluster),[1,2,6]);
assert.deepEqual(profile.filter(p=>p.q3< -1).map(p=>p.cluster),[4,7]);
assert.deepEqual(expected.map(r=>r[1]),[154,125,116,114,89,89,60,44]);
assert.deepEqual(expected.filter(row=>row[2]<271050).map(row=>row[2]),[213285,122842]);
const ctx={beginPath(){},lineTo(){},stroke(){},fillText(){},strokeRect(){},fillRect(){},arc(){},fill(){}};
const scene=makeScene(ctx,960,540,{kind:'conditional',columns,names:['PC1'],hinge:1.5,facet:'box',result});
assert.equal(scene.visible.size,791);
assert.equal(scene.boxes.length,8);
for(const [i,b] of scene.boxes.entries()){
  const {median,mean,q1,q3}=profile[i];
  close((b.median-b.mean)/(b.bottom-b.top),(mean-median)/(q3-q1));
}
const slots=result.panels[6].slots;
const linked=send({op:'brush',epoch:saved.epoch,brush:{owner:32,base:saved.rev,phase:'select',mode:'replace',slots}});
assert.equal(linked.bins.reduce((s,n)=>s+n,0),60);
assert.deepEqual(Array.from(new Uint32Array(w.memory.buffer,w.selected_slots_ptr(),w.selected_slots_len())),slots);
const pointer=w.arrow_ipc(-1);
assert(pointer);
const ipc=new Uint8Array(w.memory.buffer,pointer,w.reply_len()).slice();
const spec={op:'spatial',method:'dissolve',name:'ChicagoClusters',group:'CLkm',aggregate:'sum',column:'Pop2014'};
async function aggregate(){
  const db=await createEngine();
  try{
    await db.register('geoda',ipc);
    const {sql}=groups(spec,Object.keys(columns).map(name=>({name,numeric:true})));
    const query=await db.query(sql);
    assert.deepEqual(query.rows,expected);
    const layer=await createTools(db)(spec);
    const areas=JSON.parse(layer.geojson).features.map(({properties:p,geometry:g},i)=>{
      assert(['Polygon','MultiPolygon'].includes(g.type)&&g.coordinates.length>0);
      return [p.group_value,p.source_count,p.sum_Pop2014,layer.members[i]];
    });
    assert.deepEqual(areas,expected);
    const {sqlResult}=await import('../../apps/shared/SqlRows.ts');
    const selection=sqlResult({...query,keys},791);
    assert.deepEqual(selection.links[6].sort((a,b)=>a-b),slots);
    return {engine:'DuckDB Native',regions:areas.length,population:areas.reduce((s,r)=>s+r[2],0),selected:slots.length};
  }finally{await db.close();}
}
aggregate().then(summary=>{
  const report={passed:true,source:'https://lanselin.github.io/introbook_vol2/cluster-categories-as-variables.html',
    sha256:ref.sha256,revision:ref.revision,rows:keys.length,nativeWasmIdentical:true,
    order,profile,aggregate:summary,boundary:'The two Rust builds replay the PCA and K-Means workflow. This script checks SQL with DuckDB Native. Browser SQL is exercised by the classroom UI driver.'};
  fs.writeFileSync(join(out,'profile32.json'),JSON.stringify(report,null,2)+'\n');
  console.log(summary,profile.map(p=>p.mean));
}).catch(e=>{console.error(e);process.exitCode=1;});
