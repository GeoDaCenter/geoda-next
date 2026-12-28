// Vol. 2 Ch. 8. Reconstruct affinity weights and cut values independently.
// Compare normalized-Laplacian eigenspectra to original GeoDa, then test
// linked table edits and static React controls. No windows are launched.
const assert=require('node:assert/strict');
const {join}=require('node:path');
const {readFileSync,writeFileSync}=require('node:fs');
const {createHash}=require('node:crypto');
const {exerciseData}=require('./cluster18.cjs');
const ref=require('../reference/spectral18-legacy.json');
const {buildSync}=require('esbuild');
const {createElement:h}=require('react');
const {renderToStaticMarkup:html}=require('react-dom/server');
const component={};
const {outputFiles}=buildSync({
  stdin:{contents:['AnalysisTool','Hierarchy18','Spectral18','Advanced']
     .map(n=>"export * from './apps/shared/"+n+".tsx';").join(''),resolveDir:process.cwd()},
  platform:'node',bundle:true,format:'cjs',write:false,external:['react']
});
require('node:vm').runInNewContext(outputFiles[0].text,{module:component,require});
const {AnalysisTool,SpectralSummary,SpectralChoices,affinityChoices,crossTab,Regions,saveMembership,spiralDefaults}=component.exports;
const src='assets/demo/Spirals.geojson';
const geo=readFileSync(src);
assert.equal(createHash('sha256').update(geo).digest('hex'),ref.sha256);
const raw=JSON.parse(geo).features.map(f=>f.properties);
const n=raw.length, x=['x','y'], truth=raw.map(p=>p.cl);
assert.equal(n,300);
assert.equal(truth.filter(v=>v===1).length,150);
const total=arr=>arr.reduce((s,v)=>s+v,0);
const average=arr=>total(arr)/arr.length;
const close=(a,b,eps=1e-8)=>assert(Math.abs(a-b)<eps,a+' vs '+b);
const cols=x.map(c=>{
  const values=raw.map(p=>p[c]);
  const mu=average(values),sd=Math.sqrt(total(values.map(v=>(v-mu)**2))/(n-1));
  return values.map(v=>(v-mu)/sd);
});
const dist=raw.map((_,i)=>raw.map((_,j)=>total(cols.map(v=>(v[i]-v[j])**2))));
const nearest=dist.map((r,i)=>r.map((_,j)=>j).filter(j=>j!==i).sort((a,b)=>r[a]-r[b]));
function graph(o,labels){
  const knn=nearest.map(r=>new Set(r.slice(0,o.neighbors)));
  const cuts=[0,0],volumes=[0,0];
  const adj=dist.map((r,i)=>{
    const links=[];
    r.forEach((v,j)=>{
      if(i===j)return;
      const ab=+knn[i].has(j),ba=+knn[j].has(i);
      const w=o.affinity==='gaussian'?Math.exp(-v/(2*o.sigma**2)):o.affinity==='mutual'?ab*ba:(ab+ba)/2;
      if(w>0)links.push(j);
      volumes[labels[i]-1]+=w;
      if(labels[i]!==labels[j])cuts[labels[i]-1]+=w;
    });
    return links;
  });
  const seen=new Set();
  let components=0;
  for(const [i,row] of adj.entries()){
    if(seen.has(i)||!row.length)continue;
    const queue=[i];
    components++;seen.add(i);
    while(queue.length)for(const v of adj[queue.pop()])if(!seen.has(v)){queue.push(v);seen.add(v)}
  }
  return {components,isolates:adj.filter(v=>!v.length).length,edges:total(adj.map(v=>v.length))/2,
    ncut:total(cuts.map((v,i)=>v/(volumes[i]||1)))};
}
const choices=JSON.parse(JSON.stringify(affinityChoices(n,2)));
assert.deepEqual(choices,{neighbors:[3,6],sigma:[.707107,3.477121,6.703782]});
const specs=Object.fromEntries(Object.entries(ref.cases).map(([name,c])=>[name,
  {model:'cluster_tool',method:'spectral',x,options:{...c.options,statistics:true}}]));
assert.equal(Object.keys(specs).length,9);
const {native,epoch,send,rev,w}=exerciseData(specs,'Spirals',src,geo);
const data=send({op:'study',epoch,spec:{model:'data',geometry:true}}).result;
const report={source:'https://lanselin.github.io/introbook_vol2/implementation-6.html',
  sha256:ref.sha256,revision:ref.revision,rows:n,choices,cases:{}};
let exact=0;
for(const [name,spec] of Object.entries(specs)){
  const r=send({op:'study',epoch,spec}).result;
  assert.deepEqual(r,native[name],name+' Native / Wasm');
  const c=ref.cases[name],s=r.statistics,m=r.metrics;
  const {components,isolates,edges,ncut}=graph(spec.options,r.values);
  assert.equal(s.components,components); assert.equal(s.edges,edges); assert.equal(m.isolates,isolates);
  close(m.ncut,ncut);
  close(s.total,598);
  for(const [g,{slots}] of r.groups.entries()){
    let within=0;
    for(const [j,col] of cols.entries()){
      const values=slots.map(i=>col[i]),center=average(values);
      close(s.centers[g][j],center);
      within+=total(values.map(v=>(v-center)**2));
    }
    close(s.groups[g],within);
  }
  close(s.within,total(s.groups));close(s.ratio,1-s.within/598);
  m.eigenvalues.forEach((v,i)=>close(v,c.eigenvalues[i],1e-9));
  const delta=r.values.filter((v,i)=>v!==c.values[i]).length;
  if(components>2){
    assert.equal(name,'mutual3');
    assert.equal(components,10);assert.equal(isolates,3);
    assert(s.ratio<.04);
  }else{
    assert.deepEqual(r.values,c.values);
    close(m.within,c.within,1e-9);
    exact++;
  }
  const {ari}=crossTab(truth,r.values,2);
  if(['knn3','sigma0.08','sigma0.07'].includes(name)){
    assert.deepEqual(r.values,truth);close(ari,1);close(s.ratio,.04,.005);
  }else assert(ari<1);
  if(name==='sigma0.707107'){assert.deepEqual(m.sizes,[150,150]);close(s.ratio,.39,.005)}
  report.cases[name]={sizes:m.sizes,ari,ratio:s.ratio,ncut,components,edges,isolates,
    eigenvalues:m.eigenvalues,cppEqualLabels:delta===0,cppDifferencesAfterRelabeling:Math.min(delta,n-delta)};
}
assert.equal(exact,8);
const panel=html(h(AnalysisTool,{kind:'spectral',title:'Spectral',data,selected:[]}));
assert.equal((panel.match(/data-variable=/g)||[]).length,2);
assert.match(panel,/data-setting="k"[^>]*value="2"/);
assert.match(panel,/data-setting="neighbors"[^>]*value="3"/);
for(const key of ['3','6'])assert(panel.includes('data-affinity-value="'+key+'"'));
const gaussian=html(h(SpectralChoices,{spirals:true,params:{affinity:'gaussian'},fields:x,rows:n}));
for(const key of [...choices.sigma,.08,.07])assert(gaussian.includes('data-affinity-value="'+key+'"'));
const {knn3,mutual3}=native;
const summary=r=>html(h(SpectralSummary,{data,result:r,selected:new Set()}));
const summary3=summary(knn3);
assert.match(summary3,/0\.040813/);assert.match(summary3,/1\.000000/);
assert(summary(mutual3).includes('data-spectral-degenerate'));
assert(!summary3.includes('data-spectral-degenerate'));
const map=html(h(Regions,{data,values:knn3.values,selected:new Set()}));
assert.equal((map.match(/data-slot=/g)||[]).length,300);
const slots=[...crossTab(truth,knn3.values,2).rows[0][1][0]];
assert.deepEqual(slots,knn3.groups[0].slots);
send({op:'brush',epoch,brush:{owner:8,base:rev,phase:'select',mode:'replace',slots}});
const {keys,fields}=saveMembership(data.keys,{labels:knn3.values},'CLspectral');
const saved=send({op:'applydata',epoch,edit:{keys,fields}});
assert.equal(saved.selectedCount,150);
assert.deepEqual([...new Uint32Array(w.memory.buffer,w.selected_slots_ptr(),w.selected_slots_len())],slots);
assert.deepEqual(send({op:'study',epoch:saved.epoch,spec:{model:'data'}}).result.columns.CLspectral,truth);
Object.assign(report,{passed:true,selected:slots.length,saved:'CLspectral',cppExactPartitions:exact,
  nativeWasmIdentical:true,host:'Native, Wasm, React static markup',
  boundary:'Mutual 3 has 10 non-isolated components for k=2. Zero modes are nonunique. The eigenspectrum agrees but the partition differs from C++. No GUI interaction tested.'});
if(process.argv[2])writeFileSync(join(process.argv[2],'spectral18.json'),JSON.stringify(report,null,2)+'\n');
console.log('PASS 300 Spirals rows, 9 identical Native/Wasm results, 8 C++ partitions. Mutual 3 has nonunique zero modes. Graphs, ratios, linked cross-tab and saved labels verified.');
