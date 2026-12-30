const assert=require('node:assert/strict');
const ref=require('../reference/regional21-legacy.json');
const {fields}=require('../reference/spatial21-legacy.json');
const engine=require('./local-analysis.cjs').localAnalysis(process.argv[2],'Ceara',{fixture:ref.sha256,revision:ref.revision});
const {check,write,send}=engine;
const canonical=a=>a.map(v=>a.indexOf(v));
(async()=>{
  const {counterpart123,cuts123,edgeId123}=await import('../../apps/shared/tree-comparison.ts');
  const specs={},pairs={};
  for(const method of ['ward','single','average','complete','first']){
    const [left,right]=pairs[method]=method==='first'?['first','skater']:['redcap'+method,'schc'+method];
    const o=ref.cases[left].options;
    specs[left]={model:'cluster_tool',method:'regional21',x:fields,options:o};
    specs[right]=counterpart123(o,fields);
    assert.deepEqual(specs[right].options,ref.cases[right].options);
  }
  const fits=check('cuts123',specs),cases={};
  for(const [method,[left,right]] of Object.entries(pairs)){
    const r=fits[left],other=fits[right];
    const compare=cuts123(r,other);
    for(const key of [left,right]){
      const src=ref.cases[key],res=fits[key];
      assert.deepEqual(canonical(res.values),canonical(src.labels));
      assert.deepEqual(new Set(src.edges.map(([i,j])=>edgeId123(i,j))),new Set(res.edges.map(([i,j])=>edgeId123(i,j))));
      assert(Math.abs(src.ratio-res.metrics.betweenRatio)<1e-10);
    }
    assert.deepEqual(cuts123(r,{...other,edges:[...other.edges].reverse(),values:other.values.map(v=>13-v)}),compare);
    const slots=method==='first'?compare.matching:compare.different;
    const brush=send({op:'brush',brush:{owner:123,base:engine.rev,phase:'select',mode:'replace',slots}});
    assert.equal(brush.selectedCount,slots.length);
    cases[method]={cuts:compare,ratio:[r.metrics.betweenRatio,other.metrics.betweenRatio],count:slots.length};
    console.log(method,compare.common.length,slots.length);
  }
  assert.throws(()=>cuts123(fits.first,{...fits.skater,k:11}),/numbers/);
  assert.throws(()=>cuts123(fits.redcapward,fits.schcaverage),/trees/);
  write('cuts123',{fixture:ref.sha256,cases});
})();