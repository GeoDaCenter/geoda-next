// Project interoperability for Vol. I §20.5.5. Keep only input settings in
// the DuckDB project. Rebuild the result from its embedded data after open.
const assert=require('node:assert/strict');
const fs=require('node:fs'),{join}=require('node:path');
const {localAnalysis}=require('./local-analysis.cjs');
const {project}=require('../../apps/desktop/project.cjs');
const {viewState}=require('../../apps/shared/view-state.cjs');
const reference=require('../reference/density30-classic.json');

async function create(out){
  fs.mkdirSync(out,{recursive:true});
  const work=fs.mkdtempSync(join(out,'roundtrip-'));
  const api=localAnalysis(work,'ItalyBanks',{fixture:reference.sha256});
  const options={source:'fields',transform:'raw',distance:'euclidean',minPts:10,minSize:10,
    selection:'eom',allowSingle:false,alpha:1,legacyScores:false,tieOrder:'classic',mapSpace:'input',panel:'condensed'};
  const view=viewState('hdbscan30',['XKM','YKM'],options,{x:78,y:104,width:870,height:785});
  assert(view);
  assert.equal(viewState(view.kind,view.fields,{...options,tieOrder:'arbitrary'}),null);
  assert.equal(viewState(view.kind,view.fields,{...options,mapSpace:'paired'}),null);
  const source=join(work,'source.gdan'),target=join(out,'ItalyBanks-HDBSCAN.gda'),reopen=join(work,'opened.gdan');
  fs.writeFileSync(source,api.send({op:'save'}).text);
  await project({source,target,save:true,views:[view]});
  const decoded=await project({source:target,target:reopen});
  assert.deepEqual(decoded,[view]);
  api.open(fs.readFileSync(reopen),'project');
  const {source:input,mapSpace,panel,...settings}=decoded[0].options;
  assert.equal(input,'fields');
  assert.equal(mapSpace,'input');
  assert.equal(panel,'condensed');
  const result=api.run({model:'cluster_tool',method:'density30',x:decoded[0].fields,
    options:{...settings,method:'hdbscan'}});
  assert.deepEqual(result.values,reference.labels);
  assert.deepEqual(result.metrics.sizes,reference.metrics.sizes);
  console.log(target,result.metrics.sizes,result.metrics.noise);
}
create(process.argv[2]||'runs/italy-project').catch(error=>{console.error(error);process.exitCode=1});
