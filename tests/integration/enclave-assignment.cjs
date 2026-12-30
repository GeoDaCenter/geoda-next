// II §11.3.1.1. Recalculate all Fig 11.26 sums directly from raw columns,
// then pass the chosen complete assignment to the original AZP comparison.
const assert=require('node:assert/strict');
const {localAnalysis}=require('./local-analysis.cjs');
const ref=require('../reference/enclaves91-legacy.json');
const adj=require('../reference/arizona33-legacy.json').adjacency;
const engine=localAnalysis(process.argv[2],'Arizona14',{fixture:ref.sha256,revision:ref.revision});
const {rows,run,send,check,write}=engine;
const {keys}=run({model:'data'});
assert.deepEqual(keys,rows.map(r=>String(r.county_id)));
const core=[0,1,3,4,0,1,3,2,0,4,1,4,0,3];
const spec=(options={},x=['ue90'])=>({model:'cluster_tool',method:'maxp',x,
  options:{bound:250000,boundField:'PO90',enclaveCore:core,...options}});
const {exercise:r,equality,upper,multi,chain}=check('enclave-cases91',{
  exercise:spec(),equality:spec({bound:234253}),upper:spec({maxSize:4}),multi:spec({},['ue90','PO90']),
  chain:spec({enclaveCore:[0,1,3,4,0,0,3,2,0,4,1,4,0,3]})
});
assert.deepEqual(r.forced,[8,12]);assert.deepEqual(r.free,[0,4]);assert.deepEqual(r.changing,[1,4]);
assert.equal(r.plans.length,4);assert.equal(r.best,3);
assert.equal(equality.plans[0].valid,true);
assert.equal(upper.best,null);
assert.equal(chain.plans.length,8);
assert(chain.plans.some(p=>p.regions.some(g=>g.reason==='Disconnected')));
const cases=[r.base,...r.plans];
const printed=[1.7899,9.1840,9.1762,6.5476,6.2903];
function close(a,b,eps=1e-11){assert(Math.abs(a-b)<eps,[a,b]);}
function loss(indices,field){
  // Pairwise form of the sum of squares.
  let s=0;
  for(const i of indices)for(const j of indices)s+=(rows[i][field]-rows[j][field])**2;
  return s/(2*indices.length);
}
function checkSums(plan,fields){
  let valid=true,within=0;
  for(const [i,g] of plan.regions.entries()){
    const ids=plan.labels.flatMap((v,j)=>v===i+1?[j]:[]);
    const seen=new Set([ids[0]]);
    for(const j of seen)for(const m of adj[j])if(ids.includes(m))seen.add(m);
    const sum=ids.reduce((n,j)=>n+rows[j].PO90,0);
    assert.equal(sum,g.lower);
    const reason=seen.size!==ids.length?'Disconnected':sum<250000?'Below minimum':'';
    assert.equal(g.reason,reason);
    valid&&=!reason;
    const ss=fields.reduce((s,f)=>s+13*loss(ids,f)/loss(rows.map((_,i)=>i),f),0);
    close(ss,g.ss);within+=ss;
  }
  assert.equal(valid,plan.valid);close(within,plan.within);
}
for(const [i,plan] of cases.entries()){
  checkSums(plan,['ue90']);
  close(plan.regions[0].ss+plan.regions[3].ss,plan.affected);
  close(plan.affected,printed[i],.00025);
}
for(const p of multi.plans)checkSums(p,['ue90','PO90']);
for(const p of chain.plans)checkSums(p,['ue90']);
const invalid=[
  [spec({enclaveCore:core.slice(1)}),/32 rows/],
  [spec({enclaveCore:core.map(v=>v===2?5:v)}),/32 rows/],
  [spec({enclaveCore:ref.initial}),/32 rows/],
  [spec({enclaveCore:core.map((v,i)=>i===1?1:i===2?2:0)}),/128 combinations/],
  [{...spec(),method:'azp'},/worksheet/],
  [spec({inspectGrowth:true}),/worksheet/]
];
for(const [s,p] of invalid)assert.throws(()=>run(s),p);
const best=r.plans[r.best];assert.deepEqual(best.labels,ref.initial);
const slots=best.labels.flatMap((v,i)=>v===4?[i]:[]);
const picked=send({op:'brush',brush:{owner:91,base:engine.rev,phase:'select',mode:'replace',slots}});
assert.equal(picked.bins.reduce((s,x)=>s+x,0),5);
const edited=send({op:'applydata',edit:{keys,fields:[{field:'CLinit',values:best.labels}]}});
assert.equal(edited.selectedCount,5);
assert.deepEqual(run({model:'data'}).columns.CLinit,ref.initial);
const {azp}=check('enclaves91',{azp:{model:'cluster_tool',method:'azp',x:['ue90'],options:ref.options}});
assert.deepEqual(azp.values,ref.values);close(azp.metrics.initialSS,ref.initialSS);close(azp.metrics.withinSS,ref.withinSS);
write('enclaves91',{fixture:ref.sha256,boost:ref.boost,core,exercise:r,printed,
  variants:{equality:equality.plans[0].valid,capped:upper.best,chain:chain.plans.length,multi:multi.plans.map(p=>p.within)},
  rejected:invalid.length,keys:slots.map(i=>keys[i]).sort(),azp:{values:azp.values,metrics:azp.metrics},
  boundary:'Fig 11.26 compares regions 1 and 4 only. County 10 has 77,658 residents, so 12 + 4 + 10 falls short of 250,000. The original AZP comparison uses the best feasible assignment, not the random Max-p search.'});
