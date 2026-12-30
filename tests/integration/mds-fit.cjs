const assert=require('node:assert/strict');
const {writeFileSync}=require('node:fs');
const {join}=require('node:path');
const {exercise,geo,hash,x}=require('./italy-banks.cjs');
const specs={
  svd:{model:'cluster_tool',method:'pca',x,options:{solver:'SVD',transform:'z'}},
  ...Object.fromEntries(Object.entries({
    exact:{},power:{power:true},three:{dimensions:3,power:true},one:{power:true,iterations:1},
    center:{transform:'center'},euclidean:{algorithm:'smacof'},manhattan:{algorithm:'smacof',distance:'manhattan'},
    first:{algorithm:'smacof',iterations:1},
  }).map(([key,extra])=>[key,{model:'cluster_tool',method:'mds',x,
    options:{algorithm:'classic',transform:'z',dimensions:2,iterations:1000,inspectFit:true,...extra}}]))
};
const {native,epoch,send}=exercise(specs);
const rows=JSON.parse(geo).features.map(r=>r.properties);
const n=rows.length;
const data={keys:rows.map(r=>r.ID),columns:Object.fromEntries(x.map(f=>[f,rows.map(r=>r[f])]))};
let maxError=0,checked=0;
function close(v,w,eps=1e-10){
  const err=Math.abs(v-w)/Math.max(1,Math.abs(w));
  assert(err<eps,v+' != '+w);
  maxError=Math.max(maxError,err);checked++;
}
(async()=>{
const {pairInspector}=await import('../../apps/shared/pair-inspector.ts');
const report={passed:true,fixture:hash(geo),cases:{},n,x};
for(const [id,spec] of Object.entries(specs)){
  const {result:r}=send({op:'study',epoch,spec});
  assert.deepEqual(r,native[id],id);
  if(id==='svd')continue;
  const {power,objective,movement,scoresSquared,total,target}=r.mds.history;
  const {iterations,stress,rank}=r.metrics;
  const inspect=pairInspector(data,x,spec.options.transform,r);
  const pair=inspect(1,7);
  assert(!inspect(n,0));
  assert(!inspect(.5,0));
  const converged=!['first','one'].includes(id);
  assert.equal(r.mds.converged,converged);
  if(power.length){
    assert.equal(power.length,spec.options.dimensions);
    assert.equal(Math.max(...power.map(a=>a.length)),iterations);
    power.forEach((trace,i)=>{
      assert((trace.at(-1)[1]<1e-12)===converged);
      close(trace.at(-1)[0],scoresSquared[i]);
    });
  }
  if(objective.length){
    assert.equal(objective.length,iterations+1);
    assert.equal(movement.length,iterations);
    assert.equal(movement.at(-1)<1e-6,converged);
    for(let i=1;i<objective.length;i++)assert(objective[i]<=objective[i-1]*(1+1e-12));
    if(id==='first')assert.deepEqual(objective,native.euclidean.mds.history.objective.slice(0,2));
  }
  if(['exact','power','three'].includes(id)){
    scoresSquared.forEach((s,i)=>close(s/(n-1),native.svd.pca.eigenvalues[i]));
    for(let j=0;j<n;j++){
      const a=r.coordinates[j];
      a.forEach((v,c)=>close(Math.abs(v),Math.abs(native.svd.coordinates[j][c])));
    }
  }
  if(id==='exact'||id==='center'){
    const sums=Array(n).fill(0);
    let grand=0;
    for(let i=0;i<n;i++)for(let j=0;j<n;j++){
      const p=inspect(i,j);
      sums[i]+=p.squared/n;
      grand+=p.squared/(n*n);
      close(p.centered,p.gram);
    }
    for(let i=0;i<n;i++)close(sums[i],inspect(i,i).row);
    close(grand,pair.grand);
  }
  report.cases[id]={target,iterations,converged,stress,rank,total,scoresSquared,pair,
    power:power.map(a=>[a.length,a[0],a.at(-1)]),
    objective:objective.length?[objective[0],objective[1],objective[25]??null,objective.at(-1),movement.at(-1)]:null};
}
report.maxError=maxError;report.checked=checked;
if(process.argv[2])writeFileSync(join(process.argv[2],'diagnostic66.json'),JSON.stringify(report,null,2)+'\n');
console.log('PASS ItalyBanks, power iteration, double centering, SMACOF traces',checked,maxError);
})().catch(e=>{console.error(e);process.exitCode=1});
