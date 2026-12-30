// Resolve the Ceará projection against the original GeoDa SQLite layer.
// Its Mercator_2SP is not EPSG:4330. Compare both raw and standardized fits.
const assert=require('node:assert/strict');
const ref=require('../reference/coordinates99-legacy.json');
const engine=require('./local-analysis.cjs').localAnalysis(process.argv[2],'Ceara',{fixture:ref.sha256,revision:ref.revision});
const {check,run,send,write}=engine;
const keys=run({model:'data'}).keys;
const spec=method=>({model:'cluster_tool',method:'spatial21',x:[],options:{mode:'only',method,seed:method==='pam'?123456789:1,
  compareScale:true,cearaMercator:true}});
const methods=['kmeans','pam','ward','spectral'];
const results=check('coordinates99',Object.fromEntries(methods.map(k=>[k,spec(k)])));
const printed={kmeans:.941,pam:.933,ward:.937,spectral:.929};
const canonical=a=>a.map(v=>a.indexOf(v));
const close=(a,b,eps=1e-10)=>assert(Math.abs(a-b)<eps,[a,b]);
const cases={};
send({op:'theme',x:'sanitation',y:'infra',field:'sanitation',method:'geoquantile',k:5});
const points=results.kmeans.scaled.points;
const maxCoordinateError=Math.max(...points.flatMap((p,i)=>p.map((v,j)=>Math.abs(v-ref.points[i][j]))));
assert(maxCoordinateError<1e-6);
for(const [name,r] of Object.entries(results)){
  assert.deepEqual(points,r.scaled.points);
  const item={};
  for(const [scale,s] of [['raw',r],['zscore',r.scaled]]){
    const c=ref.cases[name+'_'+scale],f=s.metrics.betweenRatio;
    assert.deepEqual(canonical(s.values),canonical(c.labels));
    close(f,c.ratio);
    assert.equal(Math.max(...s.metrics.sizes),c.sizes[0]);
    if(scale==='zscore'){
      close(s.rawRatio,c.rawRatio);
      if(name!=='spectral')close(f,printed[name],.0005);
      else close(f,.9317095519091155);
    }
    item[scale]={ratio:f,labels:s.values,largest:Math.max(...s.metrics.sizes)};
  }
  const groups=r.scaled.groups.map(g=>g.slots.filter(i=>r.values[i]===1));
  const slots=groups.reduce((a,b)=>b.length>a.length?b:a);
  const msg=send({op:'brush',brush:{owner:99,base:engine.rev,phase:'select',mode:'replace',slots}});
  assert.equal(msg.selectedCount,slots.length);
  assert.equal(msg.bins.reduce((s,n)=>s+n,0),slots.length);
  cases[name]={...item,rawRatio:r.scaled.rawRatio,overlap:groups.map(g=>g.length),keys:slots.map(i=>keys[i]).sort()};
}
const edit=send({op:'applydata',edit:{keys,fields:[{field:'CLscaled',values:cases.spectral.zscore.labels}]}});
assert.equal(edit.selectedCount,15);
assert.deepEqual(run({model:'data'}).columns.CLscaled,cases.spectral.zscore.labels);
for(const options of [{mode:'attributes'},{epsg:4326},{mode:'auto',cearaMercator:false}]){
  const s=spec('kmeans');
  assert.throws(()=>run({...s,options:{...s.options,...options}}),/centroid-only|projected coordinates/);
}
write('coordinates99',{fixture:ref.sha256,printed,points,cases,maxCoordinateError,scales:results.kmeans.scaled.scales,
  boundary:'The book recommends Raw. Standardized projected centroids reproduce three of four displayed fit values. Spectral KNN 8 differs. GeoDa original C++ and both current engines agree on all eight partitions up to category numbering.'});
