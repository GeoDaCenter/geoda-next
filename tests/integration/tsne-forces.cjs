// Cost and force comparison on the same 261-bank layout.
const assert=require('node:assert/strict');
const ref=require('../reference/forces71-legacy.json');
const {neighborCoverage}=require('../../apps/shared/neighbor-coverage.ts');
const {localAnalysis}=require('./local-analysis.cjs');
const {hash}=require('./italy-banks.cjs');
const engine=localAnalysis(process.argv[2],'ItalyBanks',ref);
const {run,send,check,write}=engine;
const close=(a,b,tolerance=2e-11)=>assert(Math.abs(a-b)<tolerance,a+' != '+b);
const specs={};
const x=ref.cases[0].x;
for(const [i,name] of ['base','momentum'].entries()){
  const c=ref.cases[i];
  specs[name]={model:'cluster_tool',method:'tsne',x,options:{...c.options,legacyVp:true,inspect:c.slot}};
}
specs.clean={...specs.base,options:{...specs.base.options,iterations:300,legacyVp:false}};
for(const algorithm of ['classic','smacof'])specs[algorithm]={model:'cluster_tool',method:'mds',x,options:{algorithm,localFit:true}};
const results=check('forces71',specs);
const cases={};
for(const [name,r] of Object.entries(results)){
  const {points,coordinates,inspection:d,metrics}=r;
  const local=r.localFit||r.mds.localFit;
  if(!points){
    cases[name]={points:coordinates,rank:metrics.rank,local};
    continue;
  }
  const frozen=ref.cases[name==='base'?0:1];
  if(name!=='clean'){
    assert.equal(hash(Buffer.from(new Float64Array(points.flat()).buffer)),frozen.hash);
    assert.equal(metrics.kl,frozen.metrics.kl);
    for(const [i,[theta,z,fx,fy]] of frozen.frozen.entries()){
      const view=d.angles[i];
      assert.equal(view.theta,theta);
      close(view.z,z,1e-9);close(view.force[0],fx);close(view.force[1],fy);
    }
  }
  close(d.mass,1);
  const selected=d.angles.find(v=>v.theta===d.theta);
  assert.equal(selected.kl,metrics.kl);
  const point=points[d.slot];
  const norm=points.reduce((s,a,i)=>s+points.reduce((v,b,j)=>i===j?v:v+1/(1+(a[0]-b[0])**2+(a[1]-b[1])**2),0),0);
  close(norm,d.exact.z,1e-9);
  for(const view of d.angles){
    close(view.kl-d.exact.kl,Math.log(view.z/d.exact.z));
    const sum=[0,0];
    for(const c of view.cells){
      assert.equal(c.count,c.slots.length);
      const delta=c.mass.map((v,i)=>point[i]-v);
      const q=1/(1+delta[0]**2+delta[1]**2);
      for(const dim of [0,1]){
        sum[dim]+=c.count*q*q*delta[dim];
        close(c.mass[dim],c.slots.reduce((s,i)=>s+points[i][dim],0)/c.count);
      }
    }
    sum.forEach((v,i)=>close(v,view.force[i]));
  }
  cases[name]={points,rank:metrics.rank,local,diagnostic:d,options:specs[name].options};
}
assert.throws(()=>run({...specs.clean,options:{...specs.clean.options,inspect:261}}),/Select one observation/);
assert.throws(()=>neighborCoverage([[1,2]],[]));
const between=neighborCoverage(results.base.points,results.momentum.points);
const keys=JSON.parse(require('fs').readFileSync('assets/demo/ItalyBanks.geojson')).features.map(f=>String(f.id));
const inspection=cases.base.diagnostic;
const largest=inspection.angles.find(v=>v.theta===.5).cells.slice().sort((a,b)=>b.count-a.count)[0];
const brush=send({op:'brush',brush:{owner:71,base:engine.rev,phase:'select',mode:'replace',slots:largest.slots}});
assert.equal(brush.selectedCount,largest.count);
write('forces71',{fields:x,rows:261,fixture:ref.fixture,cases,between,keys:largest.slots.map(i=>keys[i]).sort(),
  chapter:'https://lanselin.github.io/introbook_vol2/t-sne.html',
  boundary:'Two frozen single-lane C++ layouts at seed 12345. The GeoDa code uses the maximum half-side of a cell, not the diagonal. Theta zero removes cell pooling but retains sparse P. The book does not publish the seed. Coverage percentages are recomputed from these layouts.'});
