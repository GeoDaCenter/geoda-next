// §§9.4 and 10.5. Match the original slider and test the neighboring
// solutions separately, without altering the bisection result.
const assert=require('node:assert/strict');
const ref=require('../reference/weights67-legacy.json');
const regional=require('../reference/regional21-legacy.json');
const {fields,adjacency,revision}=ref;
const engine=require('./local-analysis.cjs').localAnalysis(process.argv[2],'Ceara',{fixture:ref.sha256,revision});
const {check,write,send,run}=engine;
const spec=options=>({model:'cluster_tool',method:'spatial21',x:fields,options});
const manual=Object.fromEntries(Object.keys(ref.trials).map(p=>['w'+p,spec({mode:'manual',weight:+p/100})]));
const {auto,include,plain,...trials}=check('weights67',{auto:spec({mode:'auto',assess:true}),plain:spec({mode:'auto'}),
  include:spec({mode:'include'}),...manual});
const {assessment,...rest}=auto;
assert.deepEqual(rest,plain);
const close=(x,y)=>assert(Math.abs(x-y)<1e-9,x+' != '+y);
const normalized=x=>x.map(v=>x.indexOf(v));
function validate(r,c,key){
  assert.deepEqual(normalized(r.values),normalized(c.labels),key);
  close(r.metrics.betweenRatio,c.ratio);
}
const samples={};
for(const [id,r] of Object.entries(trials)){
  const p=+id.slice(1);
  assert.equal(r.spatial.applied,p/100);
  validate(r,ref.trials[p],id);
  samples[id]={labels:r.values,ratio:r.metrics.betweenRatio,components:r.metrics.components,applied:r.spatial.applied};
}
assert.deepEqual(normalized(include.values),normalized(trials.w25.values));
assert.equal(+trials.w25.metrics.betweenRatio.toFixed(3),.585);
assert.equal(+include.metrics.betweenRatio.toFixed(3),.618);
const {entries,chosen,skipped}=assessment;
assert.equal(chosen,'w89');
assert.deepEqual(skipped,[]);
assert.equal(auto.spatial.weight,ref.autoWeight);
const region={schc:'schcward',redcap:'redcapward',skater:'skater'};
for(const [id,r] of Object.entries(entries)){
  const c=id==='attributes'?ref.cases.attributes:region[id]?regional.cases[region[id]]:ref.trials[+id.slice(1)];
  validate(r,c,id);
  const joins=adjacency.reduce((n,row,i)=>n+row.filter(j=>r.values[j]===r.values[i]).length,0);
  assert.equal(r.audit.joins,joins);
  assert.equal(r.audit.links,adjacency.flat().length);
  assert.equal(r.audit.fragments.length,r.metrics.components.filter(x=>x>1).length);
}
assert.equal(auto.spatial.trace.length,ref.trace.length);
const trace=ref.trace.map(([lo,hi,w,percent,ok],i)=>{
  const step=auto.spatial.trace[i],trial=samples['w'+percent];
  assert.deepEqual(step,{weight:w,applied:percent/100,components:trial.components.reduce((x,y)=>x+y,0),connected:ok});
  assert.equal((lo+hi)/2,step.weight);
  return {...step,lo,hi};
});
for(const wrong of [{weight:-.01},{epsg:4326},{weight:1.01}])assert.throws(()=>run(spec({mode:'manual',...wrong})),/weighting|projected/);
const picked=entries.w88.audit.fragments[0].parts[0];
send({op:'theme',x:'sanitation',y:'infra',field:'sanitation',method:'geoquantile',k:5});
const brush=send({op:'brush',brush:{owner:67,base:engine.rev,phase:'select',mode:'replace',slots:picked}});
assert.equal(brush.selectedCount,picked.length);
const keys=JSON.parse(require('fs').readFileSync('assets/demo/Ceara.geojson')).features.map(f=>String(f.id));
write('weights67',{rows:184,fields,fixture:ref.sha256,trace,assessment,samples,keys:picked.map(i=>keys[i]).sort(),
  augmented:include.metrics.betweenRatio,autoWeight:auto.spatial.weight,
  chapter:'https://lanselin.github.io/introbook_vol2/spatialweightedcluster.html',
  boundary:'EPSG 32724 projected polygon centroids. C++ K-Means with 150 starts and seed 1. Attribute fit excludes XY. Bisection tests whole percentages and does not guarantee an optimal solution. Neighboring weights are separate comparisons.'});
