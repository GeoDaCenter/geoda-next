const assert=require('node:assert/strict');
const ref=require('../reference/bounds119-legacy.json');
const {fields}=require('../reference/spatial21-legacy.json');
const engine=require('./local-analysis.cjs').localAnalysis(process.argv[2],'Ceara',{fixture:ref.sha256,revision:ref.revision});
const {check,write,send,rows}=engine;
const pair=([i,j])=>Math.min(i,j)*rows.length+Math.max(i,j);
const canonical=a=>a.map(g=>a.indexOf(g));
(async()=>{
  const {inspectTreeCuts}=await import('../../apps/shared/tree-cuts.ts');
  const specs=Object.fromEntries(Object.entries(ref.cases).map(([k,c])=>[k,{
    model:'cluster_tool',method:'regional21',x:fields,options:c.options
  }]));
  const fits=check('bounds119',specs),cases={};
  for(const [name,r] of Object.entries(fits)){
    const {labels,edges,options,ratio}=ref.cases[name];
    assert.deepEqual(canonical(r.values),canonical(labels),name);
    assert.deepEqual(new Set(r.edges.map(pair)),new Set(edges.map(pair)));
    assert(Math.abs(r.metrics.betweenRatio-ratio)<1e-11);
    const {eligible,blocked,cuts}=inspectTreeCuts(r,options,rows.map(p=>p.pop));
    const best=cuts[0],slots=best.children[0].slots;
    const brush=send({op:'brush',brush:{owner:119,base:engine.rev,phase:'select',mode:'replace',slots}});
    assert.equal(brush.selectedCount,slots.length);
    cases[name]={values:r.values,k:r.k,requested:r.requested,ratio:r.metrics.betweenRatio,
      eligible,blocked,rows:cuts.map(c=>[...c.edge,+c.valid,...c.children.flatMap(p=>[p.size,p.sum])]),best};
    console.log(name,r.k,eligible,blocked,best.edge,JSON.stringify(best.children.map(c=>[c.size,c.sum])));
  }
  assert.throws(()=>inspectTreeCuts(fits.pop7,ref.cases.pop7.options,[]),/bound/);
  assert.throws(()=>inspectTreeCuts({...fits.pop7,edges:[]},ref.cases.pop7.options,rows.map(p=>p.pop)),/partition/);
  write('bounds119',{fixture:ref.sha256,cases,boundary:
    'C++ and Rust return 13 regions for requests 13–15 with minimum size 10. The text mentions 15. Only the remaining tree edges are tested, not all alternative partitions.'});
})();