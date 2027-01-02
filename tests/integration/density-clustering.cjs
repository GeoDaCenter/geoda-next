// I §20.2–5 and II §3.4–5. Independent reference from GeoDa's ANN,
// dbscan.cpp and hdbscan.cpp. All comparisons address immutable source slots.
const assert=require('node:assert/strict');
const {readFileSync,writeFileSync}=require('node:fs');
const {join}=require('node:path');
const {exercise,geo,hash,x}=require('./italy-banks.cjs');
const ref=require('../reference/density30-legacy.json');
const {buildSync}=require('esbuild');
const {createElement:h}=require('react');
const {renderToStaticMarkup:html}=require('react-dom/server');
const component={};
const {outputFiles}=buildSync({entryPoints:['apps/shared/DensityClustering.tsx'],platform:'node',
  bundle:true,format:'cjs',write:false,external:['react']});
require('node:vm').runInNewContext(outputFiles[0].text,{module:component,require});
const {DensityClustering,DensityResults,densityValues,densitySpec,densitySettings}=component.exports;
assert.equal(hash(geo),ref.sha256);
const projected=points=>densitySpec({method:'heat',source:'points',radius:10},[],
  {geometry:points.map(coordinates=>({type:'Point',coordinates}))}).options.epsg;
assert.equal(projected([[0,0],[9,12]]),3857);
assert.equal(projected([[9,12],[0,0]]),3857);
assert.equal(projected([[-87.63,41.88],[-87.62,41.91]]),32616);
assert.equal(projected([[151,-34],[151.2,-33.8]]),32756);
const spec=(fields,options)=>({model:'cluster_tool',method:'density30',x:fields,options});
const specs={heat:spec(['COORD_X','COORD_Y'],{method:'heat',radius:73000}),
  auto:spec(['XKM','YKM'],{method:'heat'}),
  mdsRaw:{model:'cluster_tool',method:'mds',x,options:{algorithm:'smacof',distance:'euclidean',dimensions:2,
    transform:'z',iterations:1000,epsilon:1e-6}}};
for(const [name,c] of Object.entries(ref.cases)){
  const {minPts,minSize,radius,selection}=c;
  const mds=name.startsWith('mds');
  for(const method of Object.keys(c.metrics)){
    const options={method,minPts,minSize,radius,selection,mds,transform:name==='mdsz'?'zscore':'raw'};
    specs[name+'_'+method]=spec(mds?x:['XKM','YKM'],options);
    if(method==='hdbscan')specs[name+'_legacy']=spec(mds?x:['XKM','YKM'],{...options,legacyScores:true});
  }
}
const {initial,native,send,epoch,rev,w}=exercise(specs);
const data=send({op:'study',epoch,spec:{model:'data',geometry:true}}).result;
const report={sources:['heat-map','dbscan','dbscanstar','HDBSCAN'].map(v=>'https://lanselin.github.io/introbook_vol1/'+v+'.html')
  .concat(['vizmds','spatializemds'].map(v=>'https://lanselin.github.io/introbook_vol2/'+v+'.html')),
  revision:ref.revision,sha256:ref.sha256,rows:261,cases:{}};
const close=(v,e,tol=1e-9)=>assert(Number.isFinite(v)&&Math.abs(v-e)<tol,v+' vs '+e);
const compare=(v,expected)=>{assert.equal(v.length,expected.length);v.forEach((x,i)=>close(x,expected[i]));};
for(const [key,job] of Object.entries(specs)){
  const r=send({op:'study',epoch,spec:job}).result;
  assert.deepEqual(r,native[key],key);
  if(!key.includes('_'))continue;
  const [name,method]=key.split('_');
  const legacy=method==='legacy';
  const old=ref.cases[name],expected=old.metrics[legacy?'hdbscan':method];
  assert.deepEqual(r.values,old[legacy?'hdbscan':method]);
  assert.deepEqual(r.metrics.sizes,expected.sizes);
  assert.equal(r.metrics.noise,expected.noise);
  close(r.metrics.fit,expected.fit);
  if(r.hierarchy){
    compare(r.core,old.core);
    compare(r.edges.map(v=>v[2]),old.distances);
    assert.equal(r.hierarchy.branches.filter(b=>b.selected).length,r.groups.length);
    const {membership,outlier,exit,parent,branches}=r.hierarchy;
    if(legacy){compare(membership,old.membership);compare(outlier,old.outlier);continue;}
    for(let i=0;i<261;i++){
      const b=branches[parent[i]];
      close(outlier[i],1-exit[i]/b.death);
      if(b.id!==branches.length-1)close(outlier[i],old.outlier[i]);
      let root=b;
      while(!root.selected&&root.id!==0)root=branches[root.parent];
      close(membership[i],root.selected?Math.min(1,exit[i]/root.death):0);
      if(root.id!==branches.length-1)close(membership[i],old.membership[i]);
    }
  }
  report.cases[key]={...r.metrics,cppExactLabels:true,...(r.hierarchy?{
    correctedMembership:r.hierarchy.membership.filter((v,i)=>Math.abs(v-old.membership[i])>1e-9).length,
    legacyScoresVerified:true}:{})};
}
close(native.heat.bandwidth,ref.bandwidth*1000,1e-6);
close(native.auto.bandwidth,124.659981,.0000005);
assert.deepEqual(native.heat.counts,ref.heat73);
assert.equal(Math.max(...ref.heat73),60);
assert.deepEqual(native.default_dbscan.metrics.sizes,[242,19]);
assert.equal(native.fifty_dbscan.metrics.noise,70);
assert.deepEqual(native.fifty_star.metrics.sizes,[100,12]);
assert.equal(native.seventy_star.metrics.noise,53);
for(const [name,fit] of Object.entries({default_dbscan:.288,border_dbscan:.960,fifty_star:.894,seventy_star:.855}))
  close(native[name].metrics.fit,fit,.0005);
assert.deepEqual(native.mds_hdbscan.metrics.sizes,[54,13,8]);
assert.deepEqual(native.mds_hdbscan.points,native.mdsRaw.coordinates);
const selected=native.mds_hdbscan.groups[0];
const fieldData=densityValues(native.mds_hdbscan,true);
for(const [kind,key] of [['heat30','heat'],['dbscan30','fifty_star'],['hdbscan30','mds_hdbscan']]){
  const o=densitySettings(kind,data);
  const fields=specs[key].x;
  const view=html(h(DensityClustering,{data,kind,selected:[]}));
  assert.match(view,/data-density-preset=/);
  if(kind==='hdbscan30')Object.assign(o,{source:'mds',minSize:7,minPts:7});
  if(kind==='dbscan30')Object.assign(o,{method:'star',minSize:10,minPts:10,radius:50});
  if(kind==='heat30')o.radius=73000;
  const test=send({op:'study',epoch,spec:densitySpec(o,fields,data)}).result;
  assert.deepEqual(test.values??test.counts,native[key].values??native[key].counts);
  const markup=html(h(DensityResults,{data,fields,o,result:test,selected,recut(){}}));
  assert.equal((markup.match(/data-plane=/g)||[]).length,1);
  if(kind==='hdbscan30'){
    assert.equal((markup.match(/data-retained="true"/g)||[]).length,3);
    assert.match(markup,/data-density-pcp=/);
    assert.match(markup,/HDB_PVAL/);
  }
  if(kind==='dbscan30')assert.match(markup,/data-cut="50"/);
}
send({op:'brush',epoch,brush:{owner:30,base:rev,phase:'select',mode:'replace',slots:selected}});
const fields=Object.entries(fieldData).map(([field,values])=>({field,values}));
const saved=send({op:'applydata',epoch,edit:{keys:initial.scene.keys,fields}});
assert.equal(saved.selectedCount,54);
assert.deepEqual([...new Uint32Array(w.memory.buffer,w.selected_slots_ptr(),w.selected_slots_len())],selected);
const table=send({op:'study',epoch:saved.epoch,spec:{model:'data'}}).result.columns;
for(const {field,values} of fields)assert.deepEqual(table[field],values);
const replay=send({op:'study',epoch:saved.epoch,spec:spec(['V1s','V2s'],{method:'hdbscan',minPts:7,minSize:7})}).result;
assert.deepEqual(replay.values,native.mds_hdbscan.values);

// Oaxaca has nested splits at equal (and almost equal) λ. The 54-point
// descendant must stay reachable independently of the retained ancestor.
const {condensedTreeLayout}=require('../../apps/shared/condensedTree.ts');
const oaxaca=readFileSync('assets/demo/Oaxaca.geojson');
const layer=send({op:'open',name:'Oaxaca',format:'geojson',sizes:[oaxaca.length,0,0,0]},oaxaca);
const fit=send({op:'study',epoch:layer.epoch,spec:spec(['AVHM00','AVRM20','CATMAX20'],
  {method:'hdbscan',transform:'zscore',distance:'euclidean',minPts:10,minSize:10,tieOrder:'current'})}).result;
assert.deepEqual(fit.metrics.sizes,[168,94,59,57,15]);
const {nodes}=condensedTreeLayout(fit.hierarchy);
const unit=nodes[0].bands[0].width/570;
assert.equal(nodes.length,13);
assert.deepEqual(nodes.filter(n=>n.junction).map(n=>n.slots.length),[387,319,151]);
assert.equal(nodes[11].slots.length,54);
for(const [i,b] of fit.hierarchy.branches.entries()){
  const node=nodes[i];
  assert.equal(node.slots.length,b.size);
  for(const band of node.bands){
    close(band.width,unit*band.size);
    assert(band.to>band.from);
  }
  if(!b.children.length)continue;
  const [left,right]=b.children.map(j=>nodes[j]);
  assert(left.x<node.x&&node.x<right.x);
  assert(node.bottom<=node.fork&&node.fork<Math.min(left.top,right.top));
  for(const child of [left,right])assert(child.slots.every(slot=>node.slots.includes(slot)));
}
console.log('PASS Oaxaca condensed tree, shared widths, nested splits and 54-point branch.');

Object.assign(report,{passed:true,host:'Native, Wasm, React static markup',nativeWasmIdentical:true,
  heat:{peak:60,bandwidth:native.heat.bandwidth},selected:54,saved:fields.map(f=>f.field),
  printedHdbscan:{clusters:7,noise:69,fit:.970,matched:false},
  boundary:'I §20.5.5, raw XKM/YKM and 10/10: current GeoDa C++ and both engines give 6 clusters and 78 noise. This differs from the printed 7 and 69. Default membership and GLOSH use the final branch maximum. Optional legacy scores reproduce the original zero for that maximum. II §3.5.4 uses an independently rerun C++ density analysis on the shared SMACOF coordinates.'});
if(process.argv[2])writeFileSync(join(process.argv[2],'density30.json'),JSON.stringify(report,null,2)+'\n');
console.log('PASS 261 banks, uniform kernel, 12 partitions, 7 legacy score comparisons, 54 linked MDS records. Geographic HDBSCAN matches C++, differs from figure 20.18.');
