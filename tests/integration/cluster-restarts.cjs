// ChicagoSDOH Vol 2 §§6.3.4, 7.2. Single-run and pooled C++ references.
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const ref=require('../reference/restarts75-legacy.json');
const engine=require('./local-analysis.cjs').localAnalysis(process.argv[2],'ChicagoSDOH',{fixture:ref.sha256,revision:ref.revision});
const {run,check,send,write,rows}=engine;
const specs={};
for(const [name,c] of Object.entries(ref.cases)){
  const median=c.method==='m';
  specs[name]={model:median?'kmedians':'kmeans',x:ref.fields,k:c.k,seed:c.seed,
    options:{init:c.method==='b'?'kmeans++':'random',distance:median?'manhattan':'euclidean',starts:c.starts,iterations:1000,
      transform:'zscore',components:4,bound:c.bound,boundField:c.bound?'Pop2014':'',inspectStarts:true,
      ...(name.startsWith('split')?{randomArithmetic:'split'}:{})}};
}
const cases={},fits=check('restarts75',specs);
for(const [name,r] of Object.entries(fits)){
  const c=ref.cases[name], t=r.initializations;
  const digest=createHash('sha256').update(Buffer.from(t.flatMap(s=>s.labels))).digest('hex');
  assert.equal(digest,c.trials,name+' every restart · C++');
  assert.deepEqual(r.labels,c.labels);
  assert.equal(r.accepted,c.accepted);
  assert.equal(r.bestSeed,c.bestSeed);
  engine.same(r.within,c.within);
  engine.same(r.ratio,c.ratio);
  const winner=t.reduce((best,item)=>{
    const sums=Array(c.k).fill(0);
    item.labels.forEach((v,i)=>sums[v]+=rows[i].Pop2014);
    assert.equal(item.feasible,Math.min(...sums)>=c.bound);
    return item.feasible&&(!best||item.cost<best.cost)?item:best;
  },null);
  assert.equal(winner.seed,c.bestSeed);
  engine.same(winner.cost,c.cost);
  const first=t[0];
  const cells=Array.from({length:r.k},()=>Array.from({length:r.k},()=>[]));
  first.labels.forEach((v,i)=>cells[v][r.labels[i]-1].push(i));
  const pairs=length=>length*(length-1)/2;
  const same=cells.flat().reduce((n,g)=>n+pairs(g.length),0);
  const split=cells.reduce((n,a)=>n+pairs(a.flat().length),0)-same;
  const joined=r.sizes.reduce((n,g)=>n+pairs(g),0)-same;
  cases[name]={labels:r.labels,trials:digest,accepted:r.accepted,bestSeed:r.bestSeed,cost:winner.cost,within:r.within,ratio:r.ratio,
    starts:t.length,first,split,joined,counts:cells.map(row=>row.map(a=>a.length))};
  if(r.distances)cases[name].distanceRatio=r.distances.ratio;
}
const changed={};
for(const name of ['first','random','bound','alt','k15']){
  const split=cases['split'+name[0].toUpperCase()+name.slice(1)];
  changed[name]=split.labels.filter((v,i)=>v!==cases[name].labels[i]).length;
}
assert.deepEqual(changed,{first:632,random:0,bound:204,alt:183,k15:745});
const keys=run({model:'data'}).keys;
for(const name of ['random','bound','splitBound','medians','medBound']){
  const c=cases[name];
  const slots=c.first.labels.flatMap((v,i)=>v===0&&c.labels[i]===c.labels[c.first.labels.indexOf(0)]?[i]:[]);
  const response=send({op:'brush',brush:{owner:75,base:engine.rev,phase:'select',mode:'replace',slots}});
  assert.equal(response.selectedCount,slots.length);
  c.cluster=c.labels[slots[0]];
  c.keys=slots.map(i=>keys[i]).sort();
}
const invalid=[
  [{randomArithmetic:'native'},/Invalid partition settings/],
  [{elbow:true},/Inspect re-runs/],
  [{starts:253},/Inspect re-runs/],
  [{explain:true},/Inspect re-runs/],
  [{starts:0},/1–1000/]
];
for(const [patch,pattern] of invalid){
  assert.throws(()=>run({...specs.random,options:{...specs.random.options,...patch}}),pattern);
}
const plain=run({...specs.random,options:{...specs.random.options,inspectStarts:false}});
assert.equal(plain.initializations,undefined);
assert.deepEqual(plain.labels,cases.random.labels);
write('restarts75',{cases,fields:ref.fields,fixture:ref.sha256,changed,rejections:invalid.length,rows:rows.length,
  boundary:'Random initialization matches the macOS arm64 reference by default. Split rounding matches clang -ffp-contract=off on the same sample. Label counts use size order, while split and joined compare pairs.'});
