// Real engine dispatch for both hosts. Includes parsing, not rendering.
const { compare, hash } = require('./large-sample-engines.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const output = path.resolve(process.env.GEODA_RESULTS || 'runs');
fs.mkdirSync(output, { recursive:true });
const folder = fs.mkdtempSync(path.join(output, 'spectral-scale-'));
const file = 'assets/demo/Points.geojson';
const geo = fs.readFileSync(file);
const spec = {
  model: 'cluster_tool', method: 'spectral', x:['Litercy','Crm_prs'],
  options:{ ...require('../../apps/shared/advanced.json').spectral.options,
    k:3, neighbors:16, starts:3, seed:12345 },
};
const {native, wasm, timings} = compare(file, geo, folder, spec);
const {values, metrics, groups} = native;
const n = 100000;
assert.equal(values.length,n);
assert.equal(groups.length,3);
const seen = new Uint8Array(n);
for (const [j,g] of groups.entries()) {
  assert.equal(g.slots.length,metrics.sizes[j]);
  for (const i of g.slots) {
    assert.equal(seen[i],0);
    assert.equal(values[i],j+1);
    seen[i]=1;
  }
}
assert(seen.every(Boolean));
assert.equal(metrics.isolates,0);
assert.equal(metrics.eigenvalues[0],0);
assert(metrics.eigenvalues[2]>metrics.eigenvalues[1] && metrics.eigenvalues[1]>0);

// Independent spatial hash instead of the Rust k-d tree. Grow a box until the
// k-th squared distance is strictly below the distance to its nearest wall.
const input = JSON.parse(geo).features;
const [x,y] = spec.x.map(key=>{
  const a=Float64Array.from(input,f=>f.properties[key]);
  const mean=a.reduce((s,v)=>s+v,0)/n;
  const sd=Math.sqrt(a.reduce((s,v)=>s+(v-mean)*(v-mean),0)/(n-1));
  return a.map(v=>(v-mean)/sd);
});
const cell=.055;
const buckets=new Map();
const id=(u,v)=>u*100000+v;
for(let i=0;i<n;i++){
  const key=id(Math.floor(x[i]/cell),Math.floor(y[i]/cell));
  if(!buckets.has(key)) buckets.set(key,[]);
  buckets.get(key).push(i);
}
const cut=[0,0,0],volume=[0,0,0];
const k=spec.options.neighbors;
for(let i=0;i<n;i++){
  const u=Math.floor(x[i]/cell),v=Math.floor(y[i]/cell);
  const near=[];
  for(let s=0;;s++){
    assert(s<200);
    for(let a=u-s;a<=u+s;a++) for(let b=v-s;b<=v+s;b++){
      if(Math.max(Math.abs(a-u),Math.abs(b-v))!==s)continue;
      for(const j of buckets.get(id(a,b))||[])if(i!==j){
        const dx=x[i]-x[j],dy=y[i]-y[j];
        near.push({j,d:dx*dx+dy*dy});
      }
    }
    if(near.length<k)continue;
    near.sort((a,b)=>a.d-b.d||a.j-b.j);
    near.length=k;
    const wall=Math.min(x[i]-(u-s)*cell,(u+s+1)*cell-x[i],y[i]-(v-s)*cell,(v+s+1)*cell-y[i]);
    if(near[k-1].d<wall*wall)break;
  }
  for(const {j} of near){
    const a=values[i]-1,b=values[j]-1;
    volume[a]++;volume[b]++;
    if(a!==b){cut[a]++;cut[b]++;}
  }
}
const ncut=cut.reduce((s,v,i)=>s+v/volume[i],0);
assert(Math.abs(ncut-metrics.ncut)<1e-11);
const result={passed:true,synthetic:true,rows:n,spec,metrics,independentNCut:ncut,cut,volume,
  inputSHA256:hash(geo),nativeSHA256:hash(JSON.stringify(native)),wasmSHA256:hash(JSON.stringify(wasm)),
  engines:['Native Rust study','Rust workspace Wasm in Node'],timings};
assert.equal(result.nativeSHA256,result.wasmSHA256);
fs.writeFileSync(path.join(output,'spectral-scale.json'),JSON.stringify(result,null,2)+'\n');
console.log('PASS 100,000 rows, spectral KNN, independent cut and matching native/Wasm results',metrics,timings);
