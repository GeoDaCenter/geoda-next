const assert=require('node:assert/strict');
const {writeFileSync}=require('node:fs');
const {join}=require('node:path');
const {exercise,geo,hash,x}=require('./italy-banks.cjs');
// GeoDa Volume 2, Figures 3.3, 3.8, 3.9. Report both the printed
// statistics and independent validation against a double-precision reference.
const cases={
  classic:['classic','euclidean',.394,.804,0],
  euclidean:['smacof','euclidean',.593,.910,421],
  manhattan:['smacof','manhattan',.363,.782,713]
};
const specs=Object.fromEntries(Object.entries(cases).map(([name,[algorithm,distance]])=>
  [name,{model:'cluster_tool',method:'mds',x,options:{algorithm,distance,dimensions:2,
    transform:'z',iterations:1000,epsilon:1e-6}}]));
const {initial,epoch,rev,send,native,w}=exercise(specs);
const report={sources:['classic-metric-scaling','smacof'].map(s=>'https://lanselin.github.io/introbook_vol2/'+s+'.html'),
  sha256:hash(geo),features:261,fields:x,cases:{}};
for (const [name,spec] of Object.entries(specs)) {
  const {result}=send({op:'study',epoch,spec});
  assert.deepEqual(result,native[name],name+' Native / Wasm');
  const {metrics,mds}=result;
  assert(mds.converged);
  const [,,stress,rank,it]=cases[name];
  assert.equal(+metrics.stress.toFixed(3),stress);
  assert.equal(+metrics.rank.toFixed(3),rank);
  assert.equal(metrics.iterations||0,it);
  report.cases[name]={metrics,fullResultSHA256:hash(JSON.stringify(result))};
}
const pick=send({op:'brush',epoch,brush:{owner:1,base:rev,phase:'select',mode:'replace',slots:[6,9]}});
assert.equal(pick.selectedCount,2);
const fields=['V1','V2'].map((field,i)=>({field,values:native.classic.coordinates.map(p=>p[i])}));
const saved=send({op:'applydata',epoch,edit:{keys:initial.scene.keys,fields}});
assert.equal(saved.selectedCount,2);
const {columns}=send({op:'study',epoch:saved.epoch,spec:{model:'data'}}).result;
for (const {field,values} of fields) assert.deepEqual(columns[field],values);
assert.deepEqual([...new Uint32Array(w.memory.buffer,w.selected_slots_ptr(),w.selected_slots_len())],[6,9]);
if (process.argv[2]) writeFileSync(join(process.argv[2],'mds17.json'),
  JSON.stringify({...report,passed:true,nativeWasmIdentical:true,saved:['V1','V2'],selectedSlots:[6,9]},null,2)+'\n');
console.log('PASS Italy Banks MDS classic / SMACOF Euclidean / Manhattan, both engines, saved dimensions and selection');
