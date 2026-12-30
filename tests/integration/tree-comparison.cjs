const assert=require('node:assert/strict');
const ref=require('../reference/regional21-legacy.json');
const {fields}=require('../reference/spatial21-legacy.json');
const engine=require('./local-analysis.cjs').localAnalysis(process.argv[2],'Ceara',{fixture:ref.sha256,revision:ref.revision});
const {check,write,send}=engine;
const canonical=a=>a.map(v=>a.indexOf(v));
(async()=>{
  const {counterpartTree,compareTreeCuts,treeEdgeId}=await import('../../apps/shared/tree-comparison.ts');
  const specs={},pairs={};
  for(const method of ['ward','single','average','complete','first']){
    const [left,right]=pairs[method]=method==='first'?['first','skater']:['redcap'+method,'schc'+method];
    const o=ref.cases[left].options;
    specs[left]={model:'cluster_tool',method:'regional21',x:fields,options:o};
    specs[right]=counterpartTree(o,fields);
    assert.deepEqual(specs[right].options,ref.cases[right].options);
  }
  const fits=check('cuts123',specs),cases={};
  for(const [method,[left,right]] of Object.entries(pairs)){
    const r=fits[left],other=fits[right];
    const compare=compareTreeCuts(r,other);
    for(const key of [left,right]){
      const src=ref.cases[key],res=fits[key];
      assert.deepEqual(canonical(res.values),canonical(src.labels));
      assert.deepEqual(new Set(src.edges.map(([i,j])=>treeEdgeId(i,j))),new Set(res.edges.map(([i,j])=>treeEdgeId(i,j))));
      assert(Math.abs(src.ratio-res.metrics.betweenRatio)<1e-10);
    }
    assert.deepEqual(compareTreeCuts(r,{...other,edges:[...other.edges].reverse(),values:other.values.map(v=>13-v)}),compare);
    const slots=method==='first'?compare.matching:compare.different;
    const brush=send({op:'brush',brush:{owner:123,base:engine.rev,phase:'select',mode:'replace',slots}});
    assert.equal(brush.selectedCount,slots.length);
    cases[method]={cuts:compare,ratio:[r.metrics.betweenRatio,other.metrics.betweenRatio],count:slots.length};
    console.log(method,compare.common.length,slots.length);
  }
  assert.throws(()=>compareTreeCuts(fits.first,{...fits.skater,k:11}),/numbers/);
  assert.throws(()=>compareTreeCuts(fits.redcapward,fits.schcaverage),/trees/);
  write('cuts123',{fixture:ref.sha256,cases});
})();