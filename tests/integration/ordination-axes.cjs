// II §§3.2.2.2–3 and 3.3.2.2. Reload the saved table using both engines.
// The first classic and power coordinates are explicitly reflected as in Fig 3.5.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {x}=require('./italy-banks.cjs');
const {localAnalysis}=require('./local-analysis.cjs');
const fixture='77c871de2c8d790cc02b96f516694b1fa76a8bc8f188fc70f637d8b460f8a168';
const engine=localAnalysis(process.argv[2],'ItalyBanks',{fixture});
const {check,rows,write,send}=engine;
const mini=(algorithm,distance,dimensions)=>({model:'cluster_tool',method:'mds',x,options:{algorithm,distance,dimensions,transform:'z',iterations:1000,epsilon:1e-6}});
const specs={
 classic:mini('classic','euclidean',2),
 pca:{model:'cluster_tool',method:'pca',x,options:{transform:'z',solver:'SVD'}},
 power:{...mini('classic','euclidean',2),options:{...mini('classic','euclidean',2).options,power:true}},
 smacof:mini('smacof','euclidean',2),
};

const keys=JSON.parse(fs.readFileSync('assets/demo/ItalyBanks.geojson')).features.map(f=>f.id);
const result=check('axes41',specs);
const fields={pca:['PC1','PC2'],classic:['V1','V2'],power:['PW1','PW2'],smacof:['SM1','SM2']};
const axes={},metrics={};
for(const [name,r] of Object.entries(result)){
  const reflect=['classic','power'].includes(name);
  const columns=fields[name].map((field,i)=>{
    const values=r.coordinates.map(row=>reflect&&i===0?-row[i]:row[i]);
    axes[field]=values;
    return {field,values};
  });
  if(name==='pca'){
    send({op:'applydata',edit:{components:fields.pca,x,options:specs.pca.options}});
  }else{
    send({op:'applydata',edit:{keys,fields:columns}});
    metrics[name]=r.metrics;
  }
}
const plots={};
for(const [name,vars] of Object.entries(fields)){
  if(name==='classic')continue;
  vars.forEach((v,i)=>{plots[name+(i+1)]={model:'scatter',x:[fields.classic[i],v]};});
}
const regressions=check('axes41-scatter',plots);
const fits={};
for(const [name,{n,full}] of Object.entries(regressions)){
  const [a,b]=plots[name].x;
  const dot=(u,v)=>axes[u].reduce((s,x,i)=>s+x*axes[v][i],0);
  const slope=dot(a,b)/dot(a,a);
  const r2=slope*dot(a,b)/dot(b,b);
  assert.equal(n,261);
  assert(Math.abs(full.slope.value-slope)<1e-11);
  assert(Math.abs(full.r2-r2)<1e-11);
  assert.equal(+r2.toFixed(3),({smacof1:.894,smacof2:.831})[name]??1);
  assert.equal(Math.sign(slope),name.startsWith('smacof')||name==='pca1'?-1:1);
  fits[name]={fields:[a,b],n,slope:full.slope.value,r2:full.r2};
}
assert.equal(+metrics.classic.stress.toFixed(3),.394);
assert.equal(+metrics.smacof.stress.toFixed(3),.593);
assert.equal(metrics.power.iterations,78);
const maxPowerError=Math.max(...fields.classic.flatMap((v,j)=>axes[v].map((value,i)=>Math.abs(value-axes[fields.power[j]][i]))));
assert(maxPowerError<1e-9);
write('axes41',{fixture,rows:rows.length,variables:x,axes,metrics,fits,maxPowerError,
  loadings:result.pca.pca.loadings.slice(0,2),eigenvalues:result.pca.pca.eigenvalues.slice(0,2),
  chapters:['classic-metric-scaling','smacof'].map(c=>'https://lanselin.github.io/introbook_vol2/'+c+'.html'),
  boundary:'Both classic solvers use the same orientation as PCA by default. Reversing V1 on export for classic and power MDS gives the signs in the book. This reflection preserves all distances.'});
