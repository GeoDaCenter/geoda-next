// Test Rust's default search against the unmodified, single-lane C++ algorithm.
// This fixture uses a fixed toolchain. The interactive app is tracked separately.
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {createHash}=require('node:crypto');
const {exerciseData}=require('./cluster18.cjs');
const ref=require('../reference/oaxaca-tsne454.json');
const hash=buffer=>createHash('sha256').update(buffer).digest('hex');
const digest=points=>{
  const bytes=Buffer.alloc(16*570);
  assert.equal(points.length,570);
  points.forEach(([x,y],i)=>{bytes.writeDoubleLE(x,i*16);bytes.writeDoubleLE(y,i*16+8)});
  return hash(bytes);
};
const source='assets/demo/Oaxaca.geojson',data=readFileSync(source);
assert.equal(hash(data),ref.fixture);
const spec={model:'cluster_tool',method:'tsne',x:ref.x,options:{...ref.options,trace:true}};
const {native,epoch,send}=exerciseData({fit:spec},ref.sample,source,data);
const wasm=send({op:'study',epoch,spec}).result;
for(const fit of [native.fit,wasm]){
  assert.equal(fit.metrics.kl,ref.metrics.kl);
  assert.equal(digest(fit.frames[0].points),ref.firstSHA256);
  assert.equal(digest(fit.points),ref.pointsSHA256);
  // C++ prints six significant digits by default.
  assert.deepEqual(fit.trace.map(r=>[r.iteration,+r.error.toPrecision(6)]),ref.trace);
}
assert.deepEqual(native.fit.trace,wasm.trace);
console.log('PASS native and Wasm Oaxaca t-SNE',wasm.points.length,wasm.metrics.kl,wasm.trace.length);
