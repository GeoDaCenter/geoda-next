const assert=require('node:assert/strict');
const ref=require('../reference/spirals115-legacy.json');
const src=require('../reference/spectral18-legacy.json');
const engine=require('./local-analysis.cjs').localAnalysis(process.argv[2],'Spirals',{fixture:ref.sha256,revision:ref.revision});
const {rows,check,write,send}=engine;
const canonical=a=>a.map(g=>a.indexOf(g));
(async()=>{
  const {classicSpecs,spiralAffinity,spiralCuts,compareSpiralClusters}=await import('../../apps/shared/spiral-clustering.ts');
  const x=['x','y'],options={...src.cases.knn3.options,statistics:true};
  const recipe={...classicSpecs(x,options.transform),spectral:{model:'cluster_tool',method:'spectral',x,options}};
  const results=check('spirals115',recipe);
  const raw=rows.map(p=>[p.x,p.y]),graph=spiralAffinity(raw,options);
  const fits=compareSpiralClusters(graph,results);
  assert.deepEqual([...results.pam.medoids].sort((a,b)=>a-b),[...ref.medoids].sort((a,b)=>a-b));
  const report={rows:rows.length,fixture:ref.sha256,edges:graph.edges.length,degree:graph.degree,
    medoids:results.pam.medoids,cases:{}};
  for(const {name,labels,ratio,slots,volumes,cut,ncut,crossing,endpoints} of fits){
    const cpp=ref.cases[name];
    assert.deepEqual(canonical(labels),canonical(cpp.labels),name);
    assert(Math.abs(ratio-cpp.ratio)<1e-11,name+' ratio '+ratio);
    const truth=[1,2].map(g=>slots.map(c=>c.filter(i=>rows[i].cl===g).length));
    const selection=endpoints.length?endpoints:slots[0];
    const count=send({op:'brush',brush:{owner:115,base:engine.rev,phase:'select',mode:'replace',slots:selection}}).selectedCount;
    assert.equal(count,selection.length);
    const inverse=spiralCuts(graph,labels.map(g=>3-g));
    assert.equal(ncut,inverse.ncut);
    assert.deepEqual(endpoints,inverse.endpoints);
    report.cases[name]={labels,ratio,truth,volumes,cut,ncut,crossing,endpoints,count};
  }
  assert.throws(()=>spiralCuts(graph,raw.map(()=>1)),/zero volume/);
  assert.throws(()=>spiralAffinity(raw,{...options,neighbors:300}),/K-NN/);
  assert.throws(()=>spiralAffinity(raw.map(()=>[0,0]),options),/constant/);
  const tie=[[1,1],[0,1],[2,1],[1,2]];
  const tieGraph=spiralAffinity(tie,{neighbors:1,affinity:'mutual',transform:'raw'});
  assert.deepEqual(tieGraph.edges,[[0,1,1]]);
  write('spirals115',report);
})();