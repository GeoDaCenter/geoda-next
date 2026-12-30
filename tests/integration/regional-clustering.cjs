// Vol. 2 Ch. 10. Independent C++ tree and partition references for Ceará.
const assert=require('node:assert/strict');
const {join}=require('node:path');
const {readFileSync,writeFileSync}=require('node:fs');
const {createHash}=require('node:crypto');
const {exerciseData}=require('./clustering.cjs');
const ref=require('../reference/regional21-legacy.json');
const {fields,adjacency}=require('../reference/spatial21-legacy.json');
const {buildSync}=require('esbuild');
const {createElement:h}=require('react');
const {renderToStaticMarkup:html}=require('react-dom/server');
const component={};
const {outputFiles}=buildSync({
  stdin:{contents:['RegionalClustering','HierarchicalClustering'].map(n=>"export * from './apps/shared/"+n+".tsx';").join(''),resolveDir:process.cwd()},
  platform:'node',bundle:true,format:'cjs',write:false,external:['react']
});
require('node:vm').runInNewContext(outputFiles[0].text,{module:component,require});
const {TreeResult,RegionalClustering,treeWeights,regionCut,cutPosition,cutFromPosition,saveMembership}=component.exports;
const src='assets/demo/Ceara.geojson',geo=readFileSync(src);
assert.equal(createHash('sha256').update(geo).digest('hex'),ref.sha256);
const specs=Object.fromEntries(Object.entries(ref.cases).map(([name,c])=>
    [name,{model:'cluster_tool',method:'regional21',x:fields,options:c.options}]));
const {native,send,epoch,rev,w}=exerciseData(specs,'Ceara',src,geo);
const data=send({op:'study',epoch,spec:{model:'data',geometry:true}}).result;
assert.equal(data.keys.length,184);
const report={sources:['spatially-constrained-hierarchical-clustering-schc','skater','redcap'].map(v=>'https://lanselin.github.io/introbook_vol2/'+v+'.html'),
  sha256:ref.sha256,revision:ref.revision,rows:184,fields,cases:{}};
const close=(v,x,eps=1e-8)=>assert(Math.abs(v-x)<eps,v+' vs '+x);
const canonical=ids=>ids.map(v=>ids.indexOf(v));
const edge=([i,j])=>Math.min(i,j)*184+Math.max(i,j);
const pairs=edges=>new Set(edges.map(edge));
let cuts=0;
function verifyGroups(r){
  assert.equal(r.groups.length,r.k);
  assert.equal(r.values.length,184);
  const seen=new Set();
  r.groups.forEach(({slots},i)=>{
    assert.equal(slots.length,r.metrics.sizes[i]);
    const todo=new Set(slots);
    const q=[slots[0]];
    todo.delete(q[0]);
    while(q.length){
      const id=q.pop();
      assert.equal(r.values[id],i+1);
      assert(!seen.has(id));seen.add(id);
      for(const j of adjacency[id])if(todo.delete(j))q.push(j);
    }
    assert.equal(todo.size,0);
  });
  assert.equal(seen.size,184);
}
for(const [name,spec] of Object.entries(specs)){
  const r=send({op:'study',epoch,spec}).result;
  assert.deepEqual(r,native[name],name);
  const c=ref.cases[name];
  assert.equal(r.edges.length,183);
  const ob=pairs(r.edges);
  assert.equal(ob.size,183);
  assert.deepEqual(ob,pairs(c.edges),name);
  assert.deepEqual(canonical(r.values),canonical(c.labels),name);
  assert(r.edges.every(([i,j,cost])=>adjacency[i].includes(j)&&Number.isFinite(cost)));
  const {sizes,betweenRatio,totalSS,withinSS}=r.metrics;
  close(betweenRatio,c.ratio);close(totalSS,1098);close(1-withinSS/totalSS,c.ratio);
  verifyGroups(r);
  if(r.cuts){
    assert.equal(r.cuts.length,19);
    for(let k=2;k<=20;k++){
      const cut=regionCut(r,k);
      const x=cutPosition(r.merges,r.n,k);
      assert.equal(cutFromPosition(r,x),k);
      assert.equal(cut.k,k);
      verifyGroups(cut);
      assert.equal(cut.edges.filter(([a,b])=>cut.values[a]===cut.values[b]).length,184-k);
      cuts++;
    }
  }else{
    assert.equal(r.trace.length,r.k-1);
    close(r.trace.reduce((s,step)=>s+step.reduction,0),totalSS-withinSS);
  }
  report.cases[name]={requested:r.requested,k:r.k,betweenRatio,sizes,treeEdges:ob.size,cppPartition:true,
     cppSameNumbers:r.values.every((v,i)=>v===c.labels[i]),boundSums:r.boundSums};
}
assert.equal(Object.keys(report.cases).length,12);assert.equal(cuts,76);
const {schcward,redcapward,skater,size,population}=native;
for(const [r,t,eps] of [[schcward,.4641,.00005],[redcapward,.4627,.00005],[skater,.4325,.00005],
    [size,.266,.0005],[population,.2231,.00005]])close(r.metrics.betweenRatio,t,eps);
assert.equal(skater.metrics.sizes[0],107);
assert.equal(redcapward.metrics.sizes[0],77);
assert.equal(schcward.metrics.sizes.filter(v=>v<=5).length,8);
assert.equal(schcward.metrics.sizes.filter(v=>v===1).length,3);
// The book describes this as "half". Both codebases actually return
// seven regions with 10 to 12 members. Pin the exact source distribution.
assert.deepEqual(size.metrics.sizes,[36,21,21,17,14,12,11,11,11,10,10,10]);
report.minSize10={printed:'half',observed10to12:size.metrics.sizes.filter(n=>n>=10&&n<=12).length};
assert.equal(population.requested,7);
assert.equal(population.k,6);
assert.equal(population.metrics.sizes.at(-1),7);
assert(population.boundSums.every(n=>n>=845238));
for(const kind of ['schc','skater','redcap']){
  const panel=html(h(RegionalClustering,{data,kind,selected:[]}));
  assert(panel.includes('Select Spatial Weights'));
  if(kind!=='schc')assert(panel.includes('Minimum Bound'));
}
const tree=html(h(TreeResult,{data,result:schcward,kind:'schc',selected:[],onCut:()=>{}}));
assert(tree.includes('data-cut="12"'));
assert.equal((tree.match(/data-leaf=/g)||[]).length,160);
const constrained=html(h(TreeResult,{data,result:population,kind:'skater',selected:[]}));
assert(constrained.includes('data-region-shortfall'));
assert(tree.includes('Save Complete Spanning Tree'));
assert(constrained.includes('Save Spanning Tree · GWT'));
assert.equal((constrained.match(/<line /g)||[]).length,178);
const gwt=[];
for(const complete of [false,true]){
  const rows=treeWeights(data,skater,complete).trim().split('\n');
  assert.match(rows.shift(),/^0 184 ".*" code7$/);
  const edges=rows.map(v=>v.split(' '));
  assert.equal(edges.length,2*(complete?183:172));
  gwt.push(edges.length);
  for(let i=0;i<edges.length;i+=2){
    const [a,b,cost]=edges[i];
    const u=data.keys.indexOf(a),v=data.keys.indexOf(b);
    assert.deepEqual(edges[i+1],[b,a,cost]);
    assert(adjacency[u].includes(v));
    if(!complete)assert.equal(skater.values[u],skater.values[v]);
    close(+cost,skater.edges.find(e=>edge(e)===edge([u,v]))[2]);
  }
}
const slots=population.groups[0].slots;
assert.equal(slots.length,43);
send({op:'brush',epoch,brush:{owner:10,base:rev,phase:'select',mode:'replace',slots}});
const {keys,fields:edited}=saveMembership(data.keys,{labels:population.values},'CLskater');
const saved=send({op:'applydata',epoch,edit:{keys,fields:edited}});
assert.equal(saved.selectedCount,slots.length);
assert.deepEqual([...new Uint32Array(w.memory.buffer,w.selected_slots_ptr(),w.selected_slots_len())],slots);
assert.deepEqual(send({op:'study',epoch:saved.epoch,spec:{model:'data'}}).result.columns.CLskater,population.values);
Object.assign(report,{passed:true,selected:slots.length,saved:'CLskater',cuts,gwtDirectedRecords:gwt,
  nativeWasmIdentical:true,host:'Native, Wasm, React static markup',
  boundary:'C++ comparison uses group membership. Equal-size groups can have different labels. GWT content checked in memory. No GUI interaction tested.'});
if(process.argv[2])writeFileSync(join(process.argv[2],'regional21.json'),JSON.stringify(report,null,2)+'\n');
console.log('PASS 184 Ceará, 12 C++ trees and partitions, 76 SCHC cuts, SKATER bounds, REDCAP, GWT records and 43 linked rows.');
