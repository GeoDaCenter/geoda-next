// Vol. I figs. 3.11-3.15. Compare both engines against the rounded
// upper triangle in the book and independently check every minimum cut.
const {localAnalysis}=require('./local-analysis.cjs');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const out=process.argv[2];
const triangle=[[18.03,47.43,30.41,36.06,45.28,54.08,63.25,77.62],[35,15.81,18.03,30.41,36.06,46.1,60.83],[42.72,29.15,50,33.54,51.48,65],[15,15,29.15,33.54,47.43],[21.21,18.03,30,45],[25,21.21,33.54],[18.03,31.62],[15]];
const checksums=fs.readFileSync('assets/checksums.txt','utf8').split('\n');
const source=name=>checksums.find(row=>row.endsWith(' assets/demo/'+name+'.geojson')).slice(0,64);
const spec=(epsg,root=0,center='centroid')=>({model:'geometry',method:'tree',options:{epsg,root,center,trace:true}});
function verify(result,root){
  const {order,points,edges,band,threshold,keys}=result;
  const n=keys.length;
  assert.deepEqual(order.slice().sort((a,b)=>a-b),Array.from({length:n},(_,i)=>i));
  assert.equal(order[0],root);
  assert.equal(edges.length,n-1);
  const bySlot=new Map(edges.map(([i,j,d])=>[i,[j,d]]));
  const distance=points.map(([x,y])=>points.map(([u,v])=>Math.hypot(x-u,y-v)));
  const min=Math.max(...distance.map((row,i)=>Math.min(...row.filter((_,j)=>j!==i))));
  assert(Math.abs(threshold-min)<1e-9);
  const links=[];
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
    if(distance[i][j]<=min) links.push([i,j]);
    if(n===9)assert.equal(+distance[i][j].toFixed(2),triangle[i][j-i-1]);
  }
  assert.deepEqual(band.map(([i,j])=>[i,j]),links);
  const used=new Set([root]);
  const steps=[];
  let total=0;
  for(const i of order.slice(1)){
    const [j,d]=bySlot.get(i);
    assert(used.has(j)&&!used.has(i));
    let cost=Infinity;
    for(const a of used)for(let b=0;b<n;b++)if(!used.has(b))cost=Math.min(cost,distance[a][b]);
    assert(Math.abs(cost-d)<1e-9&&Math.abs(distance[i][j]-d)<1e-9);
    total+=d;used.add(i);
    steps.push([keys[j],keys[i],d]);
  }
  return {points,keys,order,steps,total,threshold,links:links.length};
}
function run(name,recipe){
  const fixture=source(name);
  const m=localAnalysis(out,name,{fixture,revision:'Vol. 1 §3.4.1'});
  const results=m.check(name+'-prim49',recipe);
  const records=Object.fromEntries(Object.entries(results).map(([k,v])=>[k,verify(v,recipe[k].options.root)]));
  for(const root of [-1,1.2,m.rows.length,'0'])assert.throws(()=>m.run(spec(4326,root)),/starting/);
  const id=name==='Prim49'?'prim49':'prim49-cca';
  const report={fixture,records,negative:4};
  m.write(id,report);
  return report;
}
const toy=run('Prim49',{initial:spec(4326),reverse:spec(4326,8)});
assert.deepEqual(toy.records.initial.order.map(i=>i+1),[1,2,4,5,6,7,8,9,3]);
assert(Math.abs(toy.records.initial.total-toy.records.reverse.total)<1e-10);
const city=run('ChicagoCCA',{mean:spec(32616,0,'mean'),centroid:spec(32616)});
assert.equal(city.records.mean.steps.length,76);
assert.notEqual(city.records.mean.total,city.records.centroid.total);
