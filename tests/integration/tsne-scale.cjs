// Optional GeoDa replay. Keep corrected self-exclusion as the default.
// No renderer, benchmark, or GUI. Verify the actual f64 coordinates.
const assert=require('node:assert/strict');
const {readFileSync,writeFileSync}=require('node:fs');
const {join}=require('node:path');
const {exerciseData}=require('./clustering.cjs');
const banks=require('./italy-banks.cjs');
const ref=require('../reference/sne18-legacy.json');
const panel=require('../reference/tsne11-legacy.json');
const digest=points=>banks.hash(Buffer.from(new Float64Array(points.flat()).buffer));
const job=({x,options},legacyVp)=>({model:'cluster_tool',method:'tsne',x,options:{...options,legacyVp}});
assert.equal(banks.hash(banks.geo),ref.fixture);
const specs=Object.fromEntries(ref.cases.map((c,i)=>[i,job(c,true)]));
const {native,epoch,rev,w,send}=banks.exercise(specs);
const report={source:'https://lanselin.github.io/introbook_vol2/implementation-2.html',
  fixture:ref.fixture,revision:ref.revision,rows:261,cases:[]};
for(const [i,c] of ref.cases.entries()){
  const r=send({op:'study',epoch,spec:specs[i]}).result;
  assert.deepEqual(r,native[i]);
  assert.deepEqual(r.selfNeighborSlots,c.selfNeighborSlots);
  assert.equal(digest(r.frames[0].points),c.firstSHA256);
  assert.equal(digest(r.points),c.pointsSHA256);
  assert.equal(r.metrics.kl,c.metrics.kl);
  report.cases.push({options:c.options,kl:r.metrics.kl,firstSHA256:c.firstSHA256,
    pointsSHA256:c.pointsSHA256,legacySelfNeighbors:r.selfNeighborSlots,rank:r.metrics.rank});
}
const slots=native[0].selfNeighborSlots;
send({op:'brush',epoch,brush:{owner:31,phase:'select',mode:'replace',base:rev,slots}});
assert.deepEqual([...new Uint32Array(w.memory.buffer,w.selected_slots_ptr(),w.selected_slots_len())],slots);
const src='assets/demo/CountyPanel.geojson',raw=readFileSync(src);
assert.equal(banks.hash(raw),panel.fixture);
const high=panel.cases[1];
assert.equal(high.options.learningRate,200);
assert.equal(high.points.length,6170);
const panelRuns=[];
for(const legacyVp of [false,true]){
  const spec=job(high,legacyVp);
  const state=exerciseData({high:spec},'CountyPanel',src,raw);
  const result=state.send({op:'study',epoch:state.epoch,spec}).result;
  assert.deepEqual(result,state.native.high);
  assert.equal(digest(result.frames[0].points),digest(high.first));
  assert.equal(digest(result.points),digest(high.points));
  assert.equal(result.metrics.kl,high.metrics.kl);
  const slots=high.points.flatMap(([x],i)=>x>=0?[i]:[]);
  assert.equal(slots.length,3063);
  assert.deepEqual(result.groups[0].slots,slots);
  state.send({op:'brush',epoch:state.epoch,brush:{owner:31,phase:'select',mode:'replace',base:state.rev,slots}});
  assert.deepEqual([...new Uint32Array(state.w.memory.buffer,state.w.selected_slots_ptr(),state.w.selected_slots_len())],slots);
  panelRuns.push({legacyVp,kl:result.metrics.kl,selected:slots.length,pointsSHA256:digest(result.points)});
}
Object.assign(report,{passed:true,nativeWasmIdentical:true,selected:slots.length,cppExactBankCases:4,
  highRate:{rows:6170,revision:panel.revision,fixture:panel.fixture,options:high.options,panelRuns},
  boundary:'Fixed-seed macOS, single-lane GeoDa C++ replay. Book coordinates and random seed are unpublished. The default excludes self by ID. Legacy VP is opt-in and can retain the query itself in tied data.'});
if(process.argv[2])writeFileSync(join(process.argv[2],'sne31.json'),JSON.stringify(report,null,2)+'\n');
console.log('PASS exact single-lane C++ t-SNE. Four 261-bank cases and both modes on 6,170 rows at learning rate 200.');
