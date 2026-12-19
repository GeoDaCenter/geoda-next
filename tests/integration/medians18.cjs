// Vol. 2 §§7.2–7.3. Command-level Native and Wasm acceptance, without a GUI.
const assert=require('node:assert/strict');
const {join}=require('node:path');
const {writeFileSync}=require('node:fs');
const {exercise,ref}=require('./sdoh18.cjs');
const old=require('../reference/medians18-legacy.json');
const {buildSync}=require('esbuild');
const {createElement:h}=require('react');
const {renderToStaticMarkup:html}=require('react-dom/server');
const component={};
const {outputFiles}=buildSync({
  stdin:{contents:['Models','AnalysisTool','Hierarchy18','Partition18','Medians18','Advanced']
     .map(n=>"export * from './apps/shared/"+n+".jsx';").join(''),resolveDir:process.cwd()},
  platform:'node',bundle:true,format:'cjs',write:false,external:['react']
});
require('node:vm').runInNewContext(outputFiles[0].text,{module:component,require});
const {Models,AnalysisTool,PamSummary,Regions,PartitionSummary,pamInput,pamDefaults,partitionDefaults,
  moveCluster,saveMembership}=component.exports;
assert.equal(ref.sha256,old.sha256);
const specs={medians:{model:'kmedians',k:8,x:ref.fields,seed:1,
  options:{...partitionDefaults(true),init:'random',distance:'manhattan'}},
  geo:{model:'geometry',method:'centroid',options:{epsg:3435}}};
const base={k:8,iterations:100,transform:'zscore',distance:'manhattan',fastSwap:'on'};
for(const initialization of ['lab','build']){
  specs[initialization]={model:'cluster_tool',method:'pam',x:[],
    options:pamInput(base,{...pamDefaults(true),initialization})};
}
const {native,epoch,rev,send,data,w}=exercise(specs);
const report={sources:['k-medians','kmedoids'].map(c=>'https://lanselin.github.io/introbook_vol2/'+c+'.html'),
  sha256:old.sha256,revision:old.revision,rows:791,cases:{}};
const close=(v,x,eps=1e-8)=>assert(Math.abs(v-x)<eps,v+' vs '+x);
for(const [name,spec] of Object.entries(specs)){
  const {result:r}=send({op:'study',epoch,spec});
  assert.deepEqual(r,native[name],name+' Native / Wasm');
  if(name==='geo'){
    assert.equal(r.points.length,791);
    const delta=old.centroids.flatMap((p,i)=>p.map((v,j)=>Math.abs(v-r.points[i][j])));
    report.firstSixCentroidMaxErrorUSFoot=Math.max(...delta);
    close(report.firstSixCentroidMaxErrorUSFoot,0,.001);
    continue;
  }
  const c=old.cases[name], d=r.distances;
  const labels=r.labels||r.values, sizes=r.sizes||r.metrics.sizes;
  assert.deepEqual(labels,c.labels);
  assert.deepEqual(r.medoids||[],c.medoids);
  if(r.medoids)r.medoids.forEach((id,i)=>{
    assert.equal(labels[id],i+1);
    assert.deepEqual(r.coordinatesOfMedoids[i],native.geo.points[id]);
  });
  assert.equal(labels.length,791);
  assert.equal(sizes.length,8);
  close(d.groups.reduce((a,b)=>a+b),d.within);
  close(d.total,c.total);close(d.within,c.within);close(d.ratio,c.distanceRatio);
  close(d.betweenRatio??r.ratio,c.ratio);
  report.cases[name]={sizes,total:d.total,within:d.within,distanceRatio:d.ratio,
     mean:d.groups.map((v,i)=>v/sizes[i]),ratio:d.betweenRatio??r.ratio,
     medoids:r.medoids,keys:r.medoids?.map(i=>data.keys[i]),cppEqualLabels:true};
}
const {medians:m,lab:l}=report.cases;
close(m.total,2555.97,.005);close(m.within,1347.45,.005);close(m.distanceRatio,.527177,.0000005);
close(l.ratio,.870416,.0000005);close(l.distanceRatio,.34,.005);
close(l.mean[7],.413,.0005);close(l.mean[5],.745,.0005);close(l.mean[1],.702,.0005);
assert.deepEqual(l.sizes,[114,111,109,105,95,89,89,79]);
const panel=html(h(Models,{kind:'kmedians',data,selected:[]}));
for(const label of ['K-Medians Clustering Settings','Random initialization','Manhattan distance','Initialization Re-runs'])assert(panel.includes(label),label);
assert(!panel.includes('Elbow plot'));
const summary=html(h(PartitionSummary,{result:native.medians,dot:()=> 'blue',selected:new Set()}));
assert(summary.includes('0.527177'));
assert.equal((summary.match(/data-distance-group=/g)||[]).length,8);
assert.equal(moveCluster(native.medians,0,2).distances.groups[2],native.medians.distances.groups[0]);
const pamPanel=html(h(AnalysisTool,{kind:'pam',title:'K Medoids',data,selected:[]}));
for(const label of ['X-Centroids','Y-Centroids','EPSG 3435','LAB','BUILD','123456789'])assert(pamPanel.includes(label),label);
const pamResult=html(h(PamSummary,{data,result:native.lab,selected:new Set()}));
assert(pamResult.includes('0.870416'));
assert.equal((pamResult.match(/data-medoid-slot=/g)||[]).length,8);
const full=send({op:'study',epoch,spec:{model:'data',geometry:true}}).result;
const map=html(h(Regions,{data:full,values:native.lab.values,medoids:native.lab.medoids,selected:new Set()}));
assert.equal((map.match(/data-medoid=/g)||[]).length,8);
assert.equal((map.match(/data-slot=/g)||[]).length,791);
const slots=[...native.lab.medoids].sort((a,b)=>a-b);
send({op:'brush',epoch,brush:{owner:7,base:rev,phase:'select',mode:'replace',slots}});
const fields=[...saveMembership(data.keys,native.medians,'CLkmed').fields,
    ...saveMembership(data.keys,{labels:native.lab.values},'CLpam').fields];
const saved=send({op:'applydata',epoch,edit:{keys:data.keys,fields}});
assert.equal(saved.selectedCount,8);
assert.deepEqual([...new Uint32Array(w.memory.buffer,w.selected_slots_ptr(),w.selected_slots_len())],slots);
const table=send({op:'study',epoch:saved.epoch,spec:{model:'data'}}).result;
assert.deepEqual(table.columns.CLkmed,native.medians.labels);
assert.deepEqual(table.columns.CLpam,native.lab.values);
Object.assign(report,{passed:true,selected:slots,saved:fields.map(v=>v.field),nativeWasmIdentical:true,
  host:'Native, Wasm, React static markup',boundary:'C++ parity on K-Medians and FastPAM LAB/BUILD. Interactive desktop and browser gestures not exercised.'});
if(process.argv[2])writeFileSync(join(process.argv[2],'medians18.json'),JSON.stringify(report,null,2)+'\n');
console.log('PASS 791 tracts, 3 GeoDa partitions, 16 PAM medoids, Chicago centroids, K-Medians distances, linked records and saved groups.');
