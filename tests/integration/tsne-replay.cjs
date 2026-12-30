// GeoDa Vol. II §4.4. Complete 50-iteration diagnostic logs and snapshots.
const assert=require('node:assert/strict');
const {localAnalysis}=require('./local-analysis.cjs');
const {hash}=require('./italy-banks.cjs');
const ref=require('../reference/replay52-legacy.json');
const engine=localAnalysis(process.argv[2],'ItalyBanks',{fixture:ref.fixture,revision:ref.revision});
const {rows,run,check,send,write}=engine;
const digest=points=>hash(Buffer.from(new Float64Array(points.flat()).buffer));
const specs=Object.fromEntries(ref.cases.map((c,i)=>[i?'momentum':'base',
  {model:'cluster_tool',method:'tsne',x:c.x,options:{...c.options,legacyVp:true,trace:true}}]));

const geo=JSON.parse(require('node:fs').readFileSync('assets/demo/ItalyBanks.geojson')).features;
const keys=geo.map(f=>f.id);
assert.equal(keys[66],'162');
assert.equal(geo[66].properties.City,'LACES/LATSCH');
specs.momentum.options.matchTest={match:'dimensions',neighbors:6};
const fits=check('replay52',specs);
const cases={};
for(const [j,[name,r]] of Object.entries(fits).entries()){
  const c=ref.cases[j];
  assert.equal(r.metrics.kl,c.metrics.kl);
  assert.equal(r.trace.length,100);
  assert.equal(r.frames.length,101);
  let maxLogError=0;
  r.trace.forEach(({iteration,error},i)=>{
    const [step,expected]=c.trace[i];
    assert.equal(iteration,step);
    const delta=Math.abs(expected-error);
    maxLogError=Math.max(maxLogError,delta);
    assert(delta<=.50001*10**(Math.floor(Math.log10(Math.abs(expected)))-5));
  });
  const frames=r.frames.map(({iteration,points},i)=>{
    const hash=digest(points);
    assert.equal(iteration,c.frames[i].iteration);
    assert.equal(hash,c.frames[i].hash);
    assert.equal(points.length,261);
    return {iteration,hash,first:points[0]};
  });
  assert.equal(digest(r.points),frames.at(-1).hash);
  cases[name]={options:specs[name].options,frames,trace:r.trace,kl:r.metrics.kl,maxLogError};
}
const momentum=fits.momentum;
const {intersection:m}=momentum;
function nearest(coords){
  return coords.map((a,i)=>coords.map((b,j)=>[j,i===j?Infinity:Math.hypot(...a.map((x,k)=>x-b[k]))])
    .sort((a,b)=>a[1]-b[1]||a[0]-b[0]).slice(0,6).map(p=>p[0]));
}
const location=nearest(geo.map(f=>{
  const [lon,lat]=f.geometry.coordinates.map(v=>v*Math.PI/180);
  return [Math.cos(lat)*Math.cos(lon),Math.cos(lat)*Math.sin(lon),Math.sin(lat)];
}));
const neighbors=nearest(momentum.points);
const counts=neighbors.map((list,i)=>list.filter(n=>location[i].includes(n)).length);
assert.deepEqual(m.card,counts);
assert.equal(counts[66],1);
assert.equal(Math.max(...counts),3);
const slots=counts.flatMap((n,i)=>n===3?[i]:[]);
assert.equal(slots.length,7);
const selection=send({op:'brush',brush:{owner:52,base:engine.rev,phase:'select',mode:'replace',slots}});
assert.equal(selection.bins.reduce((s,n)=>s+n,0),7);
write('replay52',{fixture:ref.fixture,chapter:'https://lanselin.github.io/introbook_vol2/implementation-2.html',
  rows:rows.length,cases,coordinates:momentum.points,counts,cpval:m.cpval,keys:slots.map(i=>keys[i]).sort(),
  boundary:'Fixed seed 12345, legacy VP search and the macOS single-thread C++ engine. All 202 frames match. C++ logs give six significant digits. The book does not publish a seed. Its first example has final cost 0.714386 and last sampled error 0.713598. In its momentum run, row 67 has four common neighbors. This run finds one there and a maximum of three.'});
