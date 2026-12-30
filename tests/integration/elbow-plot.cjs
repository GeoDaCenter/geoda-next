const assert=require('node:assert/strict');
const ref=require('../reference/sensitivity44-legacy.json');
const engine=require('./local-analysis.cjs').localAnalysis(process.argv[2],'ChicagoSDOH',{fixture:ref.sha256,revision:ref.revision});
const {check,send,write,run}=engine;
const base={model:'kmeans',k:8,seed:1,x:ref.fields,options:{components:4,transform:'zscore',init:'kmeans++',
  distance:'euclidean',starts:150,iterations:1000,bound:0,boundField:'',elbow:true}};
const canonical=v=>v.map(g=>v.indexOf(g));
(async()=>{
  const {elbowInterval,elbowTable,elbowRefitOptions,verifyElbowRefit}=await import('../../apps/shared/elbowCurve.ts');
  const {r}=check('elbow135',{r:base});
  const rows=elbowTable(r.elbow);
  assert.equal(rows.length,20);
  for(const row of rows.slice(1)){
    const cpp=ref.cases[row.k===8?'zscore':'k'+row.k];
    assert(Math.abs(row.within-cpp.within)<1e-7&&Math.abs(row.ratio-cpp.ratio)<1e-9);
  }
  const targets=[5,10,15,8];
  const fits=check('elbow135-refit',Object.fromEntries(targets.map(k=>['k'+k,elbowRefitOptions(base,rows[k-1])])));
  const keys=run({model:'data'}).keys;
  const selections={};
  for(const k of targets){
    const {result,config}=verifyElbowRefit(base,r.elbow,fits['k'+k]);
    assert.equal(config.k,k);assert.equal(config.options.elbow,true);
    assert.equal(result.options.elbow,true);
    const cpp=ref.cases[k===8?'zscore':'k'+k];
    assert.deepEqual(canonical(result.labels),canonical(cpp.labels));
    const slots=result.labels.flatMap((v,i)=>v===1?[i]:[]);
    const brush=send({op:'brush',brush:{owner:135,base:engine.rev,phase:'select',mode:'replace',slots}});
    assert.equal(brush.selectedCount,slots.length);
    selections['k'+k]={labels:result.labels,keys:slots.map(i=>keys[i]).sort()};
  }
  assert.throws(()=>verifyElbowRefit(base,r.elbow,{...r,within:0}),/differs/);
  assert.throws(()=>elbowRefitOptions(base,rows[0]),/k ≥ 2/);
  assert.throws(()=>elbowInterval(rows,8,8),/increasing/);
  assert.equal(rows[1].relative,null);
  write('elbow135',{fixture:ref.sha256,rows,selections,intervals:[elbowInterval(rows,5,8),elbowInterval(rows,8,15)]});
})();