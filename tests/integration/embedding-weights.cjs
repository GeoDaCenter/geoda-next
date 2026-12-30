// II §§3.4–3.5. Validate a scatterplot-derived GAL matrix independently
// and reopen the resulting weights catalog with the native application core.
const assert=require('node:assert/strict');
const {localAnalysis}=require('./local-analysis.cjs');
const {x,geo}=require('./italy-banks.cjs');
const fixture='77c871de2c8d790cc02b96f516694b1fa76a8bc8f188fc70f637d8b460f8a168';
const engine=localAnalysis(process.argv[2],'ItalyBanks',{fixture});
const {send,run,check,write}=engine;
const {keys}=run({model:'data'});
const embed=(method,options)=>({model:'cluster_tool',method,x,options});
const inputs=check('embedding32-input',{
  smacof:embed('mds',{algorithm:'smacof',distance:'euclidean',dimensions:2}),
  classic3:embed('mds',{algorithm:'classic',dimensions:3,power:true}),
  tsne:embed('tsne',{perplexity:30,theta:.5,iterations:500,learningRate:200,momentum:.5,finalMomentum:.8,switch:250,seed:12345})
});
const points={
  smacof:inputs.smacof.coordinates,
  classic3:inputs.classic3.coordinates.map((p,i)=>p.concat(inputs.classic3.mds.third[i])),
  first:inputs.tsne.frames[0].points,
  tsne:inputs.tsne.points
};
const k=6,n=keys.length;
const positions=JSON.parse(geo).features.map(f=>{
  const [lon,lat]=f.geometry.coordinates.map(x=>x*Math.PI/180);
  return [Math.cos(lon)*Math.cos(lat),Math.sin(lon)*Math.cos(lat),Math.sin(lat)];
});
function directed(rows){
  return rows.map((p,i)=>rows.map((q,j)=>({j,d:i===j?Infinity:Math.hypot(...q.map((v,d)=>v-p[d]))}))
    .sort((a,b)=>a.d-b.d||a.j-b.j).slice(0,k).map(r=>r.j).sort((a,b)=>a-b));
}
const geoKnn=directed(positions);
const recipe={},expected={};
for(const [label,coords] of Object.entries(points)){
  const attr=directed(coords);
  for(const graph of ['knn','intersection']){
    const name=label+'_'+graph;
    recipe[name]={model:'cluster_tool',method:'embedding_weights',x:[],options:{graph,points:coords,keys,neighbors:k}};
    expected[name]=graph==='knn'?attr:attr.map((row,i)=>row.filter(j=>geoKnn[i].includes(j)));
  }
}
const spec=recipe.smacof_knn;
for(const patch of [{keys:keys.slice().reverse()},{neighbors:0},{neighbors:33},{points:points.smacof.slice(1)},
    {points:[[1,null],...points.smacof.slice(1)]},{points:[[1,0,1],...points.smacof.slice(1)]},{graph:'raw'},{ties:'both'}])
  assert.throws(()=>run({...spec,options:{...spec.options,...patch}}));
const embeddingExports=check('embedding32-gal',recipe);
const verify={};
for(const [name,fit] of Object.entries(embeddingExports)){
  send({op:'weights22',edit:{action:'create',kind:'gal',id:'__geoda_id',name,params:{text:fit.gal}}});
  verify[name]={model:'weights22',options:{action:'inspect',name}};
}
const reloaded=check('embedding32',verify),cases={};
for(const [name,{entry,matrix}] of Object.entries(reloaded)){
  const {dimensions,links,islands}=embeddingExports[name];
  assert.deepEqual(matrix.neighbors,expected[name]);
  assert.equal(links,entry.summary.links);
  assert.equal(islands,entry.summary.islands);
  const counts=Array.from({length:k+1},(_,d)=>matrix.neighbors.filter(s=>s.length===d).length);
  cases[name]={dimensions,links,islands,counts};
}
assert.equal(cases.classic3_intersection.dimensions,3);
assert.equal(cases.classic3_intersection.links,109);
assert.equal(cases.smacof_knn.links,1566);
assert.equal(cases.smacof_intersection.links,109);
assert.deepEqual(cases.smacof_intersection.counts,[173,67,21,0,0,0,0]);
assert.notDeepEqual(expected.first_knn,expected.tsne_knn);
const slots=expected.smacof_intersection.flatMap((row,i)=>row.length===2?[i]:[]);
const brush=send({op:'brush',brush:{owner:32,base:engine.rev,phase:'select',mode:'replace',slots}});
assert.equal(brush.bins.reduce((s,n)=>s+n,0),21);
write('embedding32',{chapter:'https://lanselin.github.io/introbook_vol2/spatializemds.html',fixture,
  n,k,cases,keys:slots.map(i=>keys[i]).sort(),selected:slots.length});
