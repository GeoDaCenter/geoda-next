// II §5.3.1.5, figures 5.3 through 5.10. Coordinates are a teaching
// illustration, distinct from the 77 real Chicago communities in hierarchy18.
const {localAnalysis}=require('./local-analysis.cjs');
const ref=require('../reference/seven34-legacy.json');
const assert=require('node:assert/strict');
const engine=localAnalysis(process.argv[2],'SevenPoints',{fixture:ref.sha256,revision:ref.revision});
const {check,send,run,write,rows}=engine;
assert.deepEqual(rows.map(p=>[p.X,p.Y]),[[2,3],[4,2],[4,5],[6,6],[7,6],[8,8],[9,6]]);
const recipes=Object.fromEntries(Object.keys(ref.cases).map(name=>{
  const [linkage,distance]=name.split('-');
  return [name,{model:'ward',k:5,x:ref.fields,options:{linkage,distance,transform:'raw',order:'size',
    legacy_ward:linkage==='ward',explain:true}}];
}));
const single=recipes['single-euclidean'];
recipes.heap={...recipes['ward-euclidean'],options:{...recipes['ward-euclidean'].options,legacy_ward:false}};
assert.throws(()=>run({...single,options:{...single.options,legacy_ward:true}}),/Original GeoDa Ward/);
assert.throws(()=>run({...single,options:{...single.options,explain:10}}),/settings/);
assert(!run({...single,options:{...single.options,explain:false}}).steps);
const result=check('seven34',recipes);
const close=(a,b)=>assert(Math.abs(a-b)<=1e-12,a+' vs '+b);
const tree=r=>r.merges.map(([a,b,d])=>[a,b,Math.sqrt(d)]);
const cases={};
for(const [name,r] of Object.entries(result)){
  const expected=ref.cases[name];
  if(expected){
    engine.same(tree(r),expected.merges);
    assert.deepEqual(r.labels,expected.labels);
    close(r.within,expected.within);close(r.ratio,expected.ratio);
  }
  const nodes=rows.map((_,i)=>[i]);
  const trace=r.steps.merges.map(({groups,costs,pair},i)=>{
    assert.deepEqual(groups.flat().sort(),[0,1,2,3,4,5,6]);
    assert.equal(costs.length,7-i);
    const [a,b,d]=tree(r)[i];
    const group=pair.flatMap(j=>groups[j]).sort();
    assert.deepEqual(group,[...nodes[a],...nodes[b]].sort());
    nodes.push(group);
    close(costs[pair[0]][pair[1]],d);
    const tied=[];
    for(let j=0;j<groups.length;j++)for(let k=0;k<j;k++){
      const cost=costs[j][k];
      close(cost,costs[k][j]);
      assert(cost>=d-1e-12);
      if(Math.abs(cost-d)<1e-12)tied.push([groups[k],groups[j]].map(u=>u.map(x=>x+1).join(',')).join(' + '));
    }
    return {group:group.map(j=>j+1),d,tied};
  });
  cases[name]={cppChecked:!!expected,trace,ratio:r.ratio};
}
const trace=cases['single-euclidean'].trace;
assert.deepEqual(trace.map(r=>r.group),[[4,5],[4,5,7],[1,2],[3,4,5,7],[3,4,5,6,7],[1,2,3,4,5,6,7]]);
assert.deepEqual(trace.map(r=>r.tied.length),[1,1,3,2,1,1]);
assert.deepEqual(trace[2].tied,['1 + 2','3 + 4,5,7','4,5,7 + 6']);
assert.deepEqual(trace.map(r=>+r.d.toFixed(2)),[1,2,2.24,2.24,2.24,2.83]);
assert.deepEqual(cases['ward-euclidean'].trace[3].group,[1,2,3]);
assert.deepEqual(cases.heap.trace[3].group,[3,4,5]);
const slots=trace[3].group.map(i=>i-1);
const picked=send({op:'brush',brush:{owner:34,base:engine.rev,phase:'select',mode:'replace',slots}});
assert.equal(picked.bins.reduce((s,v)=>s+v,0),slots.length);
write('seven34',{fixture:ref.sha256,chapter:'https://lanselin.github.io/introbook_vol2/agglomerative-clustering.html',
  rows:rows.length,cppChecks:Object.keys(ref.cases).length,cases,selected:slots.length,
  boundary:'Illustrative points from Fig. 5.3. Ward default resolves a tie at merge four differently from C++. The original Ward option reproduces the C++ tree. All seven original linkage and distance combinations checked.'});
