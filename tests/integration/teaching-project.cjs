// Exercise the actual DuckDB container with WASM-generated data and recipes.
const assert=require('node:assert/strict');
const fs=require('node:fs'),{join}=require('node:path');
const {localAnalysis}=require('./local-analysis.cjs');
const {project}=require('../../apps/desktop/project.cjs');
const {viewState,fitComparisonRow}=require('../../apps/shared/view-state.cjs');
const {partitionDefaults,partitionSpec}=require('../../apps/shared/clusterViews.cjs');
const {analysisSpec}=require('../../apps/shared/analysisViews.cjs');

async function lesson(out){
  fs.mkdirSync(out,{recursive:true});
  const work=fs.mkdtempSync(join(out,'roundtrip-'));
  const api=localAnalysis(work,'Guerry',{fixture:'ef7fc14135c2ad912d57925274357ff0839b055caa383c5ccc60570493597cbc'});
  const name='Guerry Queen',fields=['Crm_prs','Crm_prp','Litercy'];
  api.send({op:'weights22',edit:{action:'create',kind:'queen',name,id:'__geoda_id',params:{order:1,includeLower:false}}});
  const rect=i=>({x:10+i%2*738,y:i<2?75:594,width:722,height:500});
  const views=[
    viewState('weights22',[],{statistics:true,barColor:'#218077',intervals:3},rect(0)),
    viewState('pca',fields,{solver:'Eigen',axes:[0,2],reverse:true},rect(1)),
    viewState('kmeans',fields,{...partitionDefaults(),k:4,seed:17,starts:8,iterations:100,clusterOrder:[1,0,2,3]},rect(2)),
    viewState('kmedians',fields,{...partitionDefaults(false,true),k:3,seed:3,starts:4},rect(3))
  ];
  assert(views.every(Boolean),JSON.stringify(views));
  function results([,pca,k,m]){
    const weights=api.run({model:'weights22',options:{action:'inspect',name}});
    const data=api.run({model:'data',geometry:false});
    assert.equal(data.keys.length,85);
    assert.equal(weights.entry.summary.n,85);
    return [data,weights,api.run(analysisSpec(pca)),api.run(partitionSpec(k)),api.run(partitionSpec(m))];
  }
  const before=results(views);
  const source=join(work,'source.gdan'),target=join(out,'Guerry-Teaching.gda'),reopen=join(work,'opened.gdan');
  fs.writeFileSync(source,api.send({op:'save'}).text);
  await project({source,target,save:true,views});
  assert.equal(fs.readFileSync(target).toString('ascii',8,12),'DUCK');
  const decoded=await project({source:target,target:reopen});
  assert.deepEqual(decoded,views);
  api.open(fs.readFileSync(reopen),'project');
  api.same(results(decoded),before);
  for(const normal of [660,680]){
    const area={width:1440,height:950};
    const fitted=fitComparisonRow(decoded,area,normal);
    assert.deepEqual(fitted.map(v=>v.kind),views.map(v=>v.kind));
    const [a,b,c,d]=fitted.map(v=>v.rect);
    for(const r of [a,b,c,d])assert(r.width>=normal&&r.height>=440&&r.x+r.width<=area.width&&r.y+r.height<=area.height);
    assert(a.x+a.width<=b.x&&c.x+c.width<=d.x&&a.y+a.height<=c.y&&b.y+b.height<=d.y);
    assert.equal(fitComparisonRow(decoded,{width:1536,height:1200},normal),decoded);
    const stacked=[...decoded,decoded[0]];
    assert.equal(fitComparisonRow(stacked,area,normal),stacked);
    assert.equal(fitComparisonRow(decoded,{width:900,height:700},normal),decoded);
  }
  console.log(target,views.map(v=>v.kind),api.metrics());
}
lesson(process.argv[2]||'runs/teaching-project').catch(error=>{console.error(error);process.exitCode=1});
