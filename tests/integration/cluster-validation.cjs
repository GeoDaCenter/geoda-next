// Original GeoDa spatial_validation + Join Count Ratio, independent book
// equations for ARI/NID, and a cross-check of every linked contingency cell.
const assert=require('node:assert/strict');
const {join}=require('node:path');
const {readFileSync,writeFileSync}=require('node:fs');
const {createHash}=require('node:crypto');
const {exerciseData}=require('./clustering.cjs');
const ref=require('../reference/validity22-legacy.json');
const {buildSync}=require('esbuild');
const {createElement:h}=require('react');
const {renderToStaticMarkup:html}=require('react-dom/server');
const component={};
const {outputFiles}=buildSync({
  stdin:{contents:['ClusterValidation','HierarchicalClustering'].map(n=>"export * from './apps/shared/"+n+".tsx';").join(''),resolveDir:process.cwd()},
  platform:'node',bundle:true,format:'cjs',write:false,external:['react']
});
require('node:vm').runInNewContext(outputFiles[0].text,{module:component,require});
const {ClusterValidation,ValidityResults,clusterOverlap,saveMembership}=component.exports;
const src='assets/demo/Ceara.geojson',geo=readFileSync(src);
assert.equal(createHash('sha256').update(geo).digest('hex'),ref.sha256);
const spec=(origin,target,x=ref.fields)=>({model:'cluster_tool',method:'validity22',x,options:{origin,target}});
const specs=Object.fromEntries(Object.keys(ref.pairs).map(k=>[k,spec(...k.split('-'))]));
specs.map=spec('skater','kmeans');
const {native,epoch,rev,send,w,data}=exerciseData(specs,'Ceara',src,geo);
const close=(v,x,eps=1e-10)=>assert(Number.isFinite(v)&&Math.abs(v-x)<eps,v+' vs '+x);
const report={sources:['internal-validity','external-validity'].map(v=>'https://lanselin.github.io/introbook_vol2/'+v+'.html'),
  sha256:ref.sha256,revision:ref.revision,rows:184,fields:ref.fields,cases:{},pairs:{}};
const stats=b=>[b?.n||0,b?.entropy||0,b?.stdEntropy||0,b?.simpson||0,b?.stdSimpson||0];
function validate(r,name){
  const {summary,labels,detail}=ref.cases[name];
  assert.deepEqual(r.values.map(i=>r.values.indexOf(i)),labels.map(i=>labels.indexOf(i)));
  stats(r.balance).forEach((v,i)=>close(v,summary[i]));
  assert.equal(r.detail.length,12);
  let total=0,same=0;
  r.detail.forEach((d,i)=>{
    // C++ and Rust can number equal-size regions differently.
    const group=labels[r.values.indexOf(i+1)]-1;
    const row=detail[group];
    const values=[d.neighbors,d.joins,d.ratio,...(r.connected?
      [d.diameter,d.stepsPerObservation,d.ipq]:stats(d.fragmentation))];
    assert.equal(values.length,row.length);
    values.forEach((v,j)=>close(v,row[j],j===5&&r.connected?2e-8:1e-10));
    total+=row[0];same+=row[1];
  });
  close(r.ratio,same/total);
  report.cases[name]={balance:r.balance,connected:r.connected,joinCountRatio:r.ratio,
    fit:r.fit.betweenRatio,first:r.detail[0]};
}
let maxNativeWasmError=0,maxNativeWasmPath='';
function compare(a,b,path){
  if(a===b)return;
  if(a&&b&&typeof a==='object'&&typeof b==='object'){
    assert.equal(Array.isArray(a),Array.isArray(b),path);
    assert.deepEqual(Object.keys(a).sort(),Object.keys(b).sort(),path);
    for(const key of Object.keys(a))compare(a[key],b[key],path+'.'+key);
  }else if(typeof a==='number'&&typeof b==='number'&&!Number.isInteger(a)&&!Number.isInteger(b)){
    const diff=Math.abs(a-b);
    assert(diff<=1e-13,path+' '+a+' vs '+b);
    if(diff>maxNativeWasmError){maxNativeWasmError=diff;maxNativeWasmPath=path;}
  }else assert.equal(a,b,path);
}
for(const [name,job] of Object.entries(specs)){
  const r=send({op:'study',epoch,spec:job}).result;
  compare(r,native[name],name);
  if(name==='map')continue;
  const {ari,nid,counts}=r.comparison;
  close(ari,ref.pairs[name].ari);close(nid,ref.pairs[name].nid);
  report.pairs[name]={ari,nid};
  validate(r.origin,job.options.origin);validate(r.target,job.options.target);
  const slots=[];
  counts.forEach((row,i)=>row.forEach((n,j)=>{
    const intersection=clusterOverlap(r,i,j);
    assert.equal(n,intersection.length);
    slots.push(...intersection);
  }));
  assert.deepEqual(slots.sort((a,b)=>a-b),Array.from({length:184},(_,i)=>i));
}
for(const [key,v] of Object.entries({'kmeans-ward':.352,'kmeans-skater':.062,'ward-skater':.075,'schc-redcap':.910})){
  close(report.pairs[key].ari,v,.0005);
}
const ward=native['kmeans-ward'].target;
assert.equal(ward.sizes[0],29);
assert.equal(ward.detail[0].fragmentation.n,9);
close(ward.detail[0].fragmentation.stdEntropy,.797,.0005);
close(ward.detail[0].fragmentation.stdSimpson,2.258,.0005);
close(ward.detail[0].ratio,.405,.0005);
close(ward.detail[10].ratio,.476,.0005);
assert.equal(ward.detail[11].fragmentation.n,4);
const match=native.map;
const row=match.comparison.counts[1];
assert.deepEqual(row,[6,4,11,10,8,1,0,0,0,1,0,0]);
const inputs=send({op:'study',epoch,spec:{model:'data',geometry:true}}).result;
for(const kind of ['validity22','match22']){
  const panel=html(h(ClusterValidation,{kind,data:inputs,selected:[]}));
  assert.match(panel,/Select Cluster Indicator/);assert.match(panel,/Compare indicators/);
}
const slots=clusterOverlap(match,1,2);
const result=html(h(ValidityResults,{data:inputs,result:match,settings:specs.map.options,selected:slots}));
assert.equal((result.match(/data-slot=/g)||[]).length,368);
assert.equal((result.match(/data-selected="true"/g)||[]).length,22);
assert.match(result,/data-unmatched="143"/);
send({op:'brush',epoch,brush:{owner:12,base:rev,phase:'select',mode:'replace',slots}});
const fields=[...saveMembership(data.keys,{labels:match.origin.values},'CLskat').fields,
    ...saveMembership(data.keys,{labels:match.target.values},'CLkm').fields];
const saved=send({op:'applydata',epoch,edit:{keys:data.keys,fields}});
assert.equal(saved.selectedCount,11);
assert.deepEqual([...new Uint32Array(w.memory.buffer,w.selected_slots_ptr(),w.selected_slots_len())],slots);
const replay=send({op:'study',epoch:saved.epoch,spec:spec('field:CLskat','field:CLkm',[])}).result;
assert.deepEqual(replay.comparison,match.comparison);
Object.assign(report,{passed:true,nativeWasmIdentical:maxNativeWasmError===0,maxNativeWasmError,maxNativeWasmPath,selected:11,origin:41,unmatched:143,overlaps:row,
  host:'Native, Wasm, React static markup',
  boundary:'GeoDa C++ spatial_validation and sub_joincount_ratio checked for 5 partitions. SciPy supplies Ward labels. ARI and NID checked independently against book equations. Equal-size cluster IDs are compared by membership.'});
if(process.argv[2])writeFileSync(join(process.argv[2],'validity22.json'),JSON.stringify(report,null,2)+'\n');
console.log('PASS Ceará chapter 12. Five C++ validations, ten ARI/NID comparisons, 1,440 contingency cells, 11 linked rows.');
