// II §9.5. Verify every proposed target and every intermediate membership
// against the instrumented original solver and a fresh connectivity search.
const assert=require('node:assert/strict');
const ref=require('../reference/repair111-legacy.json');
const src=require('../reference/spatial21-legacy.json');
const engine=require('./local-analysis.cjs').localAnalysis(process.argv[2],'Ceara',{fixture:ref.sha256,revision:ref.revision});
const {rows,send,run,check,write}=engine,keys=run({model:'data'}).keys;
const labels=name=>src.cases[name].labels;
const options=indicator=>({mode:'repair',traceRepair:true,indicator});
const spec=indicator=>({model:'cluster_tool',method:'spatial21',x:src.fields,options:options(indicator)});
send({op:'applydata',edit:{keys,fields:['include','repair'].map(name=>({field:'Saved'+name,values:labels(name)}))}});
send({op:'theme',x:'sanitation',y:'infra',field:'sanitation',method:'geoquantile',k:5});
const results=check('repair111',{attributes:spec(''),include:spec('Savedinclude'),repair:spec('Savedrepair')});
const columns=src.fields.map(field=>{
  const v=rows.map(r=>r[field]),mean=v.reduce((s,x)=>s+x,0)/v.length;
  const sd=Math.sqrt(v.reduce((s,x)=>s+(x-mean)**2,0)/(v.length-1));
  return v.map(x=>(x-mean)/sd);
});
function component(v,start){
  const seen=new Set([start]);
  for(const i of seen)for(const j of src.adjacency[i])if(v[j]===v[i])seen.add(j);
  return seen;
}
const cases={};
for(const [name,r] of Object.entries(results)){
  const v=labels(name).slice(),before=r.spatial.before;
  const moves=r.spatial.moves;
  const expected=ref.traces[name];
  assert.deepEqual(v,before.values);
  assert.equal(moves.length,expected.length);
  const steps=[],legacy=labels(name).slice();
  expected.forEach(m=>m.slots.forEach(i=>legacy[i]=m.to));
  let mismatches=0;
  for(const [j,m] of moves.entries()){
    const choice=m.targets[m.choice];
    const target=choice.slots;
    if(JSON.stringify({from:m.from,to:m.to,slots:m.slots,target})!==JSON.stringify(expected[j]))mismatches++;
    assert.equal(choice.group,m.to);
    const sizes=m.targets.map(g=>g.slots.length);
    assert.equal(m.choice,sizes.indexOf(Math.max(...sizes)));
    const seen=new Set();
    for(const g of m.targets)for(const i of g.slots){
      assert.equal(v[i],g.group);
      assert(!seen.has(i));seen.add(i);
    }
    for(const i of m.slots){
      assert.equal(v[i],m.from);
      for(const k of src.adjacency[i])assert(m.slots.includes(k)||seen.has(k));
    }
    m.slots.forEach(i=>v[i]=m.to);
    let within=0;
    const parts=[];
    for(let g=1;g<=12;g++){
      const ids=v.flatMap((x,i)=>x===g?[i]:[]);
      const visited=new Set();
      let count=0;
      for(const i of ids)if(!visited.has(i)){
        for(const x of component(v,i))visited.add(x);
        count++;
      }
      parts.push(count);
      for(const values of columns){
        const mean=ids.reduce((s,i)=>s+values[i],0)/ids.length;
        within+=ids.reduce((s,i)=>s+(values[i]-mean)**2,0);
      }
    }
    assert.deepEqual(m.components,parts);
    assert(Math.abs(within-m.withinSS)<1e-9);
    steps.push({from:m.from,to:m.to,slots:m.slots,choice:m.choice,sizes,target,parts,within:m.withinSS});
  }
  assert.deepEqual(v,r.values);
  assert(r.metrics.components.every(v=>v===1));
  if(name==='attributes')assert.deepEqual(v,src.cases.repair.labels);
  assert.deepEqual(v,legacy);
  cases[name]={mismatches,steps,before:before.metrics,final:r.metrics,values:v};
}
const selected=cases.attributes.steps[71].slots;
const brush=send({op:'brush',brush:{owner:111,base:engine.rev,phase:'select',mode:'replace',slots:selected}});
assert.equal(brush.selectedCount,3);
assert.equal(brush.bins.reduce((s,n)=>s+n,0),3);
assert.throws(()=>run({...spec(''),options:{mode:'attributes',traceRepair:true}}),/repair mode/);
write('repair111',{fixture:ref.sha256,cases,keys:selected.map(i=>keys[i]).sort(),boundary:
  'C11 and C12 tie in size. C12 here is the four-singleton class. Same-label component merges do not change the visible partition. C++ uses a size comparator to build a heap but a pointer comparator to pop it. The deterministic order can differ between moves. Compare the recorded final assignments and verify all intermediate decisions independently.'});
