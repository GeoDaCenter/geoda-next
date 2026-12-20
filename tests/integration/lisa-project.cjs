// Export self-contained GeoDa I Chapters 16–18 with data but
// without precomputed LISA values. Both hosts re-run the saved recipe.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {localAnalysis}=require('./local-analysis.cjs');
const {project}=require('../../apps/desktop/project.cjs');
const example=require('../../apps/shared/lisa-example.cjs');

(async()=>{
  const out=process.argv[2];
  assert(out,'Supply an output directory');
  const sources=new Map();
  for(const item of example.examples){
    if(process.argv[3]&&item.id!==process.argv[3])continue;
    const name=example.sample(item);
    if(!sources.has(name)){
      const fixture=name==='ChicagoSDOH'?require('../reference/lisa28-legacy.json').fixture:
        '67d112a1178f072cc4309b869ce1336fec7f86def2acc62037d13b9d60fe2254';
      const api=localAnalysis(out,name,{fixture});
      const file=path.resolve(out,name.toLowerCase()+'.gdan');
      fs.writeFileSync(file,api.send({op:'save'}).text,{flag:'wx'});
      sources.set(name,file);
    }
    const source=sources.get(name);
    const views=example.views(item);
    const target=path.resolve(out,item.file);
    assert(!fs.existsSync(target),'Choose an empty destination');
    await project({save:true,source,target,views});
    const reread=path.resolve(out,item.id+'.gdan');
    assert.deepEqual(await project({source:target,target:reread}),views);
    assert.equal(fs.readFileSync(source,'utf8'),fs.readFileSync(reread,'utf8'));
    console.log(target);
  }
  assert(sources.size,'Unknown project example');
})();
