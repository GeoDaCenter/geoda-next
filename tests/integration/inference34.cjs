// Book I §13.5.2.1. Normality and randomization are analytic approximations.
// Only the observed I is checked against the GeoDa scatter implementation.
const assert=require('node:assert/strict');
const {localAnalysis}=require('./local-analysis.cjs');
const ref=require('../reference/moran23-legacy.json');
const {check,write,rows}=localAnalysis(process.argv[2],'ChicagoCCA',ref);
const recipe={};
for(const [label,name] of [['queen',''],['rook','@rook']]){
  const spec=options=>({model:'weights22',options:{name,action:'moran',
    params:{kind:'moran',fields:['INCPERCAP'],...options}}});
  recipe[label]=spec({analytical:true});
  recipe[label+'Smooth']=spec({lowess:true});
}
const result=check('inference34',recipe),report={fixture:ref.fixture};
for(const k of ['queen','rook']){
  const r=result[k],scatter=result[k+'Smooth'].full;
  assert(Math.abs(r.i-ref.cases[k].i)<1e-13);
  assert(Math.abs(r.i-scatter.i)<1e-13);
  assert.equal(r.n,77);
  assert.equal(r.s0,77);
  for(const model of [r.normal,r.random]){
    assert(model.variance>0&&model.z>0&&model.upper<.00001);
    assert.equal(model.upper*2,model.twoSided);
    assert.equal(model.lower+model.upper,1);
  }
  const sample=scatter.slots.filter(i=>scatter.z[i]>=0&&scatter.z[i]<=.8).sort((a,b)=>scatter.z[a]-scatter.z[b]);
  const dips=sample.slice(1).filter((i,k)=>scatter.curve[i]<scatter.curve[sample[k]]);
  if(k==='queen')assert(dips.length>0,'Figure 13.12');
  assert(scatter.curve.length===77&&scatter.curve.every(Number.isFinite));
  report[k]={...r,keys:r.pairs.map(p=>p.slots.map(i=>String(rows[i].area_num_1)).sort()),
    smooth:{n:scatter.curve.length,dips:dips.length,interval:sample.length}};
}
write('inference34',report);
