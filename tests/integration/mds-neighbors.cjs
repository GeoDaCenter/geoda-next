// Vol. 2 §§3.2–3.5. Count intersections independently using full sorts and chordal distances.
const {exercise,geo,hash,x}=require('./italy-banks.cjs');
const assert=require('node:assert/strict');
const {writeFileSync}=require('node:fs');
const {join}=require('node:path');
const specs={};
for(const [name,options] of Object.entries({
  classic:{},power:{power:true},power3:{dimensions:3,power:true},exact3:{dimensions:3},
  euclidean:{algorithm:'smacof'},manhattan:{algorithm:'smacof',distance:'manhattan'},
  earlier:{match:'variables'},later:{match:'variables',ties:'last'}
})){
  specs[name]={model:'cluster_tool',method:'mds',x,
    options:{algorithm:'classic',neighbors:6,match:'dimensions',...options}};
}
const {initial,epoch,send,native}=exercise(specs);
const rows=JSON.parse(geo).features;
const n=rows.length;
const spherical=rows.map(f=>{
  const [lon,lat]=f.geometry.coordinates.map(x=>x*Math.PI/180);
  return [Math.cos(lat)*Math.cos(lon),Math.cos(lat)*Math.sin(lon),Math.sin(lat)];
});
const columns=x.map(name=>{
  const a=rows.map(f=>f.properties[name]);
  const mean=a.reduce((s,v)=>s+v,0)/n;
  const sd=Math.sqrt(a.reduce((s,v)=>s+(v-mean)**2,0)/(n-1));
  return a.map(v=>(v-mean)/sd);
});
const z=rows.map((_,i)=>columns.map(col=>col[i]));
function nearest(points,last){
  return points.map((p,i)=>points.map((q,j)=>({j,d:i===j?Infinity:Math.hypot(...p.map((v,h)=>v-q[h]))}))
    .sort((a,b)=>a.d-b.d||(last?b.j-a.j:a.j-b.j)).slice(0,6).map(({j})=>j));
}
function intersect(a,b){return a.map((ids,i)=>ids.filter(j=>b[i].includes(j)).sort((p,q)=>p-q))}
function edgeCount(g){return g.reduce((s,row)=>s+row.length,0)}
const geographic=nearest(spherical);
const output={source:'https://lanselin.github.io/introbook_vol2/spatializemds.html',sha256:hash(geo),k:6,rows:n,graphs:{}};
const graphs={};
for(const [name,spec] of Object.entries(specs)){
  const {result}=send({op:'study',epoch,spec});
  assert.deepEqual(result,native[name],name+' host mismatch');
  const {intersection:g,third,converged}=result.mds;
  assert(converged);
  const points=spec.options.match==='variables'?z:result.coordinates.map((p,i)=>third?[...p,third[i]]:p);
  const edges=graphs[name]=nearest(points,spec.options.ties==='last');
  assert.deepEqual(g.neighbors,intersect(edges,geographic));
  assert.equal(edgeCount(g.neighbors),g.links);
  assert.deepEqual(g.card,g.neighbors.map(ns=>ns.length));
  const counts=[...new Set(g.card)].sort().map(c=>g.card.filter(v=>v===c).length);
  for (const [i,m] of g.card.entries()){
    if(!m) assert.equal(g.cpval[i],null);
    else if(m<=3) assert(Math.abs(g.cpval[i]-[null,.12550612542,.00627530627,.00013333984][m])<1e-11);
  }
  output.graphs[name]={links:g.links,counts,density:g.density,coverage:g.coverage,iterations:result.metrics.iterations};
}
for(const [name,density] of Object.entries({classic:.14,euclidean:.16,manhattan:.16}))
  assert.equal(+output.graphs[name].density.toFixed(2),density);
assert.deepEqual(output.graphs.euclidean.counts,[173,67,21]);
assert.deepEqual(output.graphs.earlier.counts,[155,81,19,6]);
assert.deepEqual(output.graphs.later.counts,[155,82,18,6]);
const slot=initial.scene.keys.indexOf('306');
assert.deepEqual(z[initial.scene.keys.indexOf('75')],z[initial.scene.keys.indexOf('445')]);
assert.equal(initial.scene.keys[graphs.earlier[slot][5]],'75');
assert.equal(initial.scene.keys[graphs.later[slot][5]],'445');
output.tie={id:'306',earlier:'75',later:'445'};
for(const [a,b] of [['classic','power'],['exact3','power3']]){
  const cols=r=>r.coordinates.flat().concat(r.mds.third||[]);
  const diff=cols(native[a]).map((v,i)=>Math.abs(v-cols(native[b])[i]));
  assert(Math.max(...diff)<1e-9);
}
const keys=initial.scene.keys;
let current=epoch;
for(const name of ['classic','euclidean']){
  const fields=[0,1].map(i=>({field:name+i,values:native[name].coordinates.map(p=>p[i])}));
  current=send({op:'applydata',epoch:current,edit:{keys,fields}}).epoch;
}
const counts=[];
for(const [a,b] of [['classic','euclidean'],['euclidean','manhattan'],['classic','manhattan']]){
  const spec={...specs[b],options:{...specs[b].options,compare:[a+'0',a+'1']}};
  const {result}=send({op:'study',epoch:current,spec});
  const g=result.mds.intersection;
  assert.deepEqual(g.neighbors,intersect(graphs[a],graphs[b]));
  counts.push(g.links);
}
assert.deepEqual(counts,[726,956,666]);
const lower=counts[0]+counts[1]-n*6;
assert(lower>n*n*.00085);
output.between={classicEuclidean:counts[0],euclideanManhattan:counts[1],classicManhattan:counts[2],
  minimumClassicManhattan:lower,printedPercent:.08,recomputedPercent:counts[2]*100/(n*n),status:'textbook-conflict'};
const {card,cpval}=native.euclidean.mds.intersection;
current=send({op:'applydata',epoch:current,edit:{keys,fields:[{field:'card',values:card},{field:'cpval',values:cpval}]}}).epoch;
const table=send({op:'study',epoch:current,spec:{model:'data'}}).result;
assert.deepEqual(table.columns.card,card);
assert.deepEqual(table.columns.cpval,cpval);
if(process.argv[2]) writeFileSync(join(process.argv[2],'neighbors17.json'),
 JSON.stringify({...output,passed:true,nativeWasmIdentical:true,independentChecks:true},null,2)+'\n');
console.log('PASS directed KNN, exact match probabilities, ties, GAL, saved fields, 2D/3D power; printed classic–Manhattan density differs');
