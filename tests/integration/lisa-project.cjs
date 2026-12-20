// Export self-contained GeoDa I Figures 16.2 and 16.15 with data but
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
  const api=localAnalysis(out,'Oaxaca',{fixture:'67d112a1178f072cc4309b869ce1336fec7f86def2acc62037d13b9d60fe2254'});
  const source=path.resolve(out,'oaxaca.gdan');
  fs.writeFileSync(source,api.send({op:'save'}).text,{flag:'wx'});
  for(const item of example.examples){
    const views=example.views(item);
    const target=path.resolve(out,item.file);
    assert(!fs.existsSync(target),'Choose an empty destination');
    await project({save:true,source,target,views});
    const reread=path.resolve(out,item.id+'.gdan');
    assert.deepEqual(await project({source:target,target:reread}),views);
    assert.equal(fs.readFileSync(source,'utf8'),fs.readFileSync(reread,'utf8'));
    console.log(target);
  }
})();
