// Max-p §11.3. Every accepted construction lineage is kept in input ID order.
const assert=require('node:assert/strict');
const old=require('../reference/zoning22-legacy.json');
const ref=require('../reference/maxp87-legacy.json');
const engine=require('./local-analysis.cjs').localAnalysis(process.argv[2],'Ceara',{fixture:ref.sha256,revision:ref.revision});
const {check,run,send,write}=engine;
const spec=options=>({model:'cluster_tool',method:'maxp',x:ref.fields,options});
const plans={};
for(const name of Object.keys(ref.cases)){
 const o=old.cases[name].options;
 plans[name]=spec({...o,serialSa:o.search==='sa',inspectGrowth:true,statistics:true});
}
const results=check('growth87',plans);
const cases={};
const {keys}=run({model:'data'});
for(const [name,r] of Object.entries(results)){
 const c=ref.cases[name],oldMap=old.cases[name],g=r.growth;
 assert.deepEqual(r.values,oldMap.values);
 assert.deepEqual(g.counts,c.growth);
 assert.equal(g.finalists.length,c.finalists.length);
 assert.equal(g.best,c.best);
 assert.equal(g.serial,oldMap.options.search==='sa');
 engine.same(r.metrics.withinSS,oldMap.withinSS);
 engine.same(r.metrics.betweenRatio,oldMap.ratio);
 engine.same(g.finalists.at(-1).initialSS,oldMap.initialSS);
 for(const [i,a] of g.finalists.entries()){
   const b=c.finalists[i];
   assert.deepEqual(a.initial,b.initial);
   // GeoDa's MaxpRegionMaker numbers from 1, RegionMaker from 0.
   assert.deepEqual(a.final,b.final.map(id=>id+1));
   assert.equal(a.seed,b.seed);
   assert.equal(a.searchSeed,b.searchSeed);
   engine.same(a.initialSS,b.initialSS);
   engine.same(a.withinSS,b.withinSS);
 }
 const winner=g.finalists[g.best];
 engine.same(r.metrics.initialSS,winner.initialSS);
 assert.equal(Math.min(...g.finalists.map(v=>v.withinSS)),winner.withinSS);
 const moved=winner.initial.flatMap((v,i)=>v!==winner.final[i]?[i]:[]);
 const state=send({op:'brush',brush:{owner:87,base:engine.rev,phase:'select',mode:'replace',slots:moved}});
 assert.equal(state.selectedCount,moved.length);
 cases[name]={growth:g,labels:r.values,regions:r.metrics.regions,initialSS:r.metrics.initialSS,
  withinSS:r.metrics.withinSS,betweenRatio:r.metrics.betweenRatio,populations:r.metrics.lowerSums,
  keys:moved.map(i=>keys[i]).sort()};
}
const bad=plans.max10.options;
for(const patch of [{serialSa:true},{starts:0},{starts:10000},{inspectGrowth:42},{bound:0,minSize:1}]){
 assert.throws(()=>run(spec({...bad,...patch})));
}
assert.throws(()=>run({model:'cluster_tool',method:'azp',x:ref.fields,options:{...bad,k:12}}),/Max-p/);
write('growth87',{fixture:ref.sha256,fields:ref.fields,cases,rejections:6,
  boundary:'C++ serial control with Boost 1.90 and the existing erased-iterator guard. The initial SS in the historical output is the last candidate, not necessarily the winner. GeoDa Next reports both. The textbook reports different fit ratios.'});
