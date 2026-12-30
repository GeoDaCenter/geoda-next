// I §§20.5.5.1–2. Keep original ANN distances, original scores and
// corrected hierarchy scoring distinct. Score bins include all noise points.
const assert=require('node:assert/strict');
const {writeFileSync}=require('node:fs');
const {join}=require('node:path');
const {exercise,hash,geo}=require('./italy-banks.cjs');
const ref=require('../reference/density30-legacy.json');
assert.equal(hash(geo),ref.sha256);
const specs={};
for(const key of ['fifty','k9','k11','k12','leaf']){
  const {minPts,minSize,selection}=ref.cases[key];
  for(const legacyScores of [false,true]){
    specs[key+(legacyScores?'Old':'')]={model:'cluster_tool',method:'density30',x:['XKM','YKM'],
      options:{method:'hdbscan',minPts,minSize,selection,legacyScores}};
  }
}
const {native,send,epoch,initial}=exercise(specs);
const cases={};
for(const [key,spec] of Object.entries(specs)){
  const r=send({op:'study',epoch,spec}).result;
  assert.deepEqual(r,native[key]);
  const original=ref.cases[key.replace('Old','')];
  assert.deepEqual(r.values,original.hdbscan);
  const {membership,outlier,scoreBreaks,parent,exit,branches}=r.hierarchy;
  const close=(a,b)=>assert(Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<1e-10);
  for(let i=0;i<261;i++){
    close(r.core[i],original.core[i]);
    if(spec.options.legacyScores){
      close(membership[i],original.membership[i]);
      close(outlier[i],original.outlier[i]);
    }else{
      let j=parent[i];
      close(outlier[i],1-exit[i]/branches[j].death);
      while(j&&!branches[j].selected)j=branches[j].parent;
      close(membership[i],j?Math.min(1,exit[i]/branches[j].death):0);
    }
  }
  cases[key]={membership,outlier,scoreBreaks,clusters:r.values};
}
const report={passed:true,revision:ref.revision,fixture:hash(geo),keys:initial.scene.keys,cases};
writeFileSync(join(process.argv[2],'scores78.json'),JSON.stringify(report)+'\n');
console.log('PASS scores78 · 261 rows × 10 modes, 20 Natural Breaks maps');
