// Book I, ch. 21 is conceptual. Reuse §3.5's real Chicago aggregation
// to demonstrate the scale effect, comparing both hosts against direct OLS.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {exerciseData}=require('./clustering.cjs');
const out=process.argv[2];
const source='assets/demo/ChicagoCCA.geojson';
function fit(src,name,prefix) {
  const x=['2000_POP','TOT_POP'].map(k=>prefix+k);
  const spec={model:'scatter',x};
  const {native,send,epoch,rev}=exerciseData({pop:spec},name,src,fs.readFileSync(src));
  const wasm=send({op:'study',epoch,rev,spec}).result;
  assert.deepEqual(native.pop,wasm);
  const {n,r2,slope,intercept}=wasm.full;
  const pairs=JSON.parse(fs.readFileSync(src)).features.map(f=>x.map(k=>f.properties[k]));
  assert.equal(n,pairs.length);
  const sum=fn=>pairs.reduce((total,[a,b])=>total+fn(a,b),0);
  // Raw moments, independent of the centered sums in Rust.
  const sx=sum(a=>a),sy=sum((a,b)=>b),xx=n*sum(a=>a*a)-sx*sx;
  const yy=n*sum((a,b)=>b*b)-sy*sy,xy=n*sum((a,b)=>a*b)-sx*sy;
  assert(Math.abs(r2-xy*xy/(xx*yy))<1e-12);
  assert(Math.abs(slope.value-xy/xx)<1e-12);
  assert(Math.abs(intercept.value-(sy-xy/xx*sx)/n)<1e-8);
  return {n,r2,slope:slope.value,intercept:intercept.value};
}
const areas=fit(source,'ChicagoCCA','');
const districts=fit(path.join(out,'Districts17.geojson'),'Districts','sum_');
assert.equal(areas.n,77);
assert.equal(districts.n,9);
assert(districts.r2>areas.r2&&districts.slope<areas.slope);
fs.writeFileSync(path.join(out,'scale26.json'),JSON.stringify({
  passed:true,hosts:['native','wasm'],areas,districts,
  source:'https://lanselin.github.io/introbook_vol1/CHlimits.html',derived:true
},null,2)+'\n');
console.log('PASS scale example',areas.r2,districts.r2);
