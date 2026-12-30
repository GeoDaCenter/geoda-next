// Chapters 7 and 8. Separate classroom Manhattan distances from GeoDa's
// transformed fast medoid cost. Check swaps and eigenpairs independently.
const assert=require('node:assert/strict');
const {localAnalysis}=require('./local-analysis.cjs');
const ref=require('../reference/seven34-legacy.json');
const engine=localAnalysis(process.argv[2],'SevenPoints',{fixture:ref.sha256,revision:ref.revision});
const {rows,run,check,write,send}=engine;
const pam=(patch={})=>({model:'cluster_tool',method:'pam',x:['X','Y'],
  options:{k:2,iterations:100,transform:'raw',distance:'manhattan',fastSwap:'off',initialization:'build',explain:true,...patch}});
const recipes={greedy:pam(),manual:pam({seedRows:[3,6]}),first:pam({seedRows:[3,6],swaps:[[3,2]]}),book:pam({seedRows:[3,6],swaps:[[3,2],[6,4],[2,1]]}),limited:pam({seedRows:[3,6],iterations:1}),fast:pam({explain:false,fastSwap:'on'})};

const close=(a,b,eps=1e-10)=>assert(Math.abs(a-b)<eps,a+' vs '+b);
for(const patch of [{seedRows:[3,3]},{seedRows:[2,9]},{iterations:101},{swaps:[[3,0]]},
  {seedRows:[3,6],swaps:[[6,5],[5,6]]},{initialization:'lab'}])assert.throws(()=>run(pam(patch)));
const result=check('medoids48',recipes);
const {book,manual,greedy}=result;
const sums=book.pamSteps.distances.map(row=>row.reduce((s,v)=>s+v,0));
assert.deepEqual(sums,[43,38,27,24,25,38,33]);
const obj=m=>rows.reduce((s,r)=>s+Math.min(...m.map(i=>Math.abs(r.X-rows[i].X)+Math.abs(r.Y-rows[i].Y))),0);
for(const r of [book,manual,greedy]){
  for(const step of r.pamSteps.steps){
    assert.equal(obj(step.medoids),step.cost);
    assert.equal(step.trials.length,10);
    for(const t of step.trials){
      assert.equal(obj(step.medoids.map(i=>i===t.remove?t.insert:i))-step.cost,t.delta);
      assert.equal(t.delta,t.gain+t.penalty);
    }
  }
  assert.equal(r.metrics.cost,12);
}
assert.deepEqual(result.first,book);
assert.deepEqual(book.pamSteps.steps.map(s=>s.cost),[20,15,13,12]);
assert.deepEqual(manual.pamSteps.steps.map(s=>s.cost),[20,14,13,12]);
assert.deepEqual(greedy.pamSteps.steps.map(s=>s.cost),[14,13,12]);
assert.deepEqual(book.medoids,[4,1]);
const picked=send({op:'brush',brush:{owner:48,base:engine.rev,phase:'select',mode:'replace',slots:book.medoids}});
assert.equal(picked.bins.reduce((s,v)=>s+v,0),2);
const medians=require('../reference/medians18-legacy.json');
const chicago=localAnalysis(process.argv[2],'ChicagoSDOH',{fixture:medians.sha256,revision:medians.revision});
const methods=chicago.check('starts48',Object.fromEntries(['lab','build'].map(initialization=>[initialization,
  {model:'cluster_tool',method:'pam',x:[],options:{k:8,iterations:100,transform:'zscore',distance:'manhattan',
    fastSwap:'on',initialization,centroid:3435,...(initialization==='lab'?{seed:123456789}:{})}}])));
const starts={};
for(const [name,r] of Object.entries(methods)){
  const source=medians.cases[name];
  assert.deepEqual(r.values,source.labels);
  assert.deepEqual(r.medoids,source.medoids);
  close(r.distances.ratio,source.distanceRatio,1e-7);
  starts[name]={cost:r.metrics.cost,ratio:r.distances.ratio,medoids:r.medoids,values:r.values};
}
chicago.write('starts48',{fixture:medians.sha256,rows:791,starts});
const spectral=require('../reference/spectral18-legacy.json');
const spirals=localAnalysis(process.argv[2],'Spirals',{fixture:spectral.sha256,revision:spectral.revision});
const settings=Object.fromEntries(['knn3','mutual3','knn6','sigma0.08','sigma0.707107'].map(name=>[name,
  {model:'cluster_tool',method:'spectral',x:['x','y'],options:{...spectral.cases[name].options,statistics:true,inspect:0}}]));
assert.throws(()=>spirals.run({...settings.knn3,options:{...settings.knn3.options,inspect:300}}),/valid graph row/);
const graphs=spirals.check('laplacian48',settings),cases={};
for(const [name,r] of Object.entries(graphs)){
  const {graphRow:g,metrics:m,statistics:s}=r;
  const neighbors=g.weights.flatMap((v,i)=>v>0?[i]:[]);
  const degree=g.weights.reduce((s,v)=>s+v,0);
  close(degree,g.degrees[0]);
  close(g.raw.reduce((s,v)=>s+v,0),0);
  assert.equal(g.normalized[0],1);
  let residual=0;
  const source=spectral.cases[name];
  for(let j=0;j<2;j++){
    close(m.eigenvalues[j],source.eigenvalues[j],1e-6);
    const vector=g.embedding.map((v,i)=>v[j]*(g.degrees[i]>0?Math.sqrt(g.degrees[i]):1));
    const entry=g.normalized.reduce((s,b,i)=>s+b*vector[i],0);
    residual=Math.max(residual,Math.abs(entry-m.eigenvalues[j]*vector[0]));
  }
  assert(residual<1e-8);
  if(name!=='mutual3')assert.deepEqual(r.values,source.values);
  cases[name]={...g,degree,neighbors,residual,eigenvalues:m.eigenvalues,ratio:s.ratio,components:s.components,sizes:m.sizes};
}
spirals.write('laplacian48',{fixture:spectral.sha256,rows:300,cases,
  boundary:'Inspect row 1. Symmetric normalized Laplacian has diagonal 1 on isolates too. Mutual 3 has more connected components than requested clusters; compare eigenvalues rather than an arbitrary basis of the null space.'});
write('medoids48',{fixture:ref.sha256,rows:7,sums,chapter:'https://lanselin.github.io/introbook_vol2/kmedoids.html',
  manual:manual.pamSteps,book:book.pamSteps,greedy:greedy.pamSteps,medoids:book.medoids.map(i=>String(i+1)).sort(),
  boundary:'Fig. 7.3 sums for IDs 2 and 6 are 38, not 32 and 37. Exact BUILD gains after 4 favor 1 or 2. For seeds 4/7, 7 to 1 saves six, while 4 to 3 saves five. The explicit second path follows the text.'});
