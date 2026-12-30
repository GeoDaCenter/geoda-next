const assert=require('node:assert/strict');
const fs=require('node:fs');
const {localAnalysis}=require('./local-analysis.cjs');
const ref=require('../reference/modes79-legacy.json');
const labelError=(a,b)=>{
  const k=Math.max(...a),m=Array.from({length:k},()=>Array(k).fill(0));
  a.forEach((v,i)=>m[v-1][b[i]-1]++);
  const count=(i,cols)=>i===k?0:Math.max(...cols.map(j=>m[i][j]+count(i+1,cols.filter(x=>x!==j))));
  return a.length-count(0,m.map((_,i)=>i));
};
const summary={};
const expected={
  Spirals:{mutual3:[139,0],mutual4:[0,109],knn2:[90,35],knn3:[0],mutual6:[0]},
  Chicago:{mutual2:[17,13],mutual3:[5,25],mutual4:[27,0],mutual5:[0,0],mutual6:[37,0],knn2:[20,12],knn3:[14,0],mutual3k3:[37,21],mutual4k3:[26,0]}
};
const close=(a,b,eps=1e-10)=>assert(Number.isFinite(a)&&Math.abs(a-b)<eps,a+' vs '+b);
const {spectralModeFields}=(()=>{
  const bundle=require('esbuild').buildSync({entryPoints:['apps/shared/SpectralModes.tsx'],platform:'node',external:['react'],bundle:true,format:'cjs',write:false});
  const component={};
  require('node:vm').runInNewContext(bundle.outputFiles[0].text,{module:component,require});
  return component.exports;
})();
for(const [name,refset] of Object.entries(ref.datasets)){
 const {fields,cases}=refset;
 const engine=localAnalysis(process.argv[2],name,{fixture:refset.sha256,revision:ref.revision});
 const {run,check,rows,send}=engine;
 const recipes={};
 const spec=(c,singleProjection)=>({model:'cluster_tool',method:'spectral',x:fields,
  options:{...c.options,statistics:true,modeDetails:true,singleProjection}});
 for(const [id,c] of Object.entries(cases)){
   recipes[id]=spec(c,false);
   if(c.components>c.options.k)recipes[id+'Single']=spec(c,true);
 }
 const out=check('modes79'+name,recipes);
 const records={};
 for(const [key,r] of Object.entries(out)){
   const id=key.replace(/Single$/,'');
   const c=cases[id],s=r.statistics,t=r.modes,m=r.metrics;
   const error=labelError(r.values,c.labels);
   const vectors=t.embedding.map((row,i)=>row.map(v=>v*Math.sqrt(t.degrees[i]||1)));
   const align=x=>m.eigenvalues.map((_,j)=>Math.abs(vectors.reduce((sum,row,i)=>sum+row[j]*x[i][j],0)));
   const alignment=align(c.embedding),fit=align(c.projected);
   const delta=r.values.filter((v,i)=>v!==c.labels[i]).length;
   const n=rows.length,k=c.options.k;
   assert.equal(t.groups.length,c.components);
   assert.equal(t.isolates.length,c.isolates);
   assert.equal(t.single,key!==id);
   assert.equal(error,expected[name][id][+t.single],key);
   assert(t.residual.every(v=>v<1e-10));
   for(let j=0;j<k;j++){
     close(t.minimum[j],c.eigenvalues[j]);
     close(m.eigenvalues[j],t.single?c.spectrum[j]:c.eigenvalues[j]);
     if(t.single)close(fit[j],1,1e-9);
     for(let h=0;h<k;h++)close(vectors.reduce((sum,row)=>sum+row[j]*row[h],0),+(h===j));
   }
   if(t.single&&c.alignment.every(v=>v>.999999)){
     assert.equal(error,0);
     alignment.forEach(a=>close(a,1,1e-9));
     close(m.within,c.within,1e-7);
   }
   if(name==='Spirals'&&key==='mutual3Single'){
     assert.deepEqual(r.values,c.labels);
     assert.deepEqual(m.sizes,[163,137]);
     assert.deepEqual(t.ranks,[1,11]);
     assert.deepEqual(t.multiplicity,[10,1]);
     close(c.rayleigh[1],.00121016553,1e-10);
     close(m.eigenvalues[1],c.rayleigh[1]);
     const slots=t.groups[9].filter(i=>r.values[i]===2);
     assert.equal(slots.length,31);
     const {keys}=run({model:'data'});
     const fields=spectralModeFields(r,'SP');
     assert.equal(send({op:'brush',brush:{owner:79,base:engine.rev,phase:'select',mode:'replace',slots}}).selectedCount,31);
     const edit=send({op:'applydata',edit:{keys,fields}});
     assert.equal(edit.selectedCount,31);
     const {columns}=run({model:'data'});
     fields.forEach(f=>assert.deepEqual(columns[f.field],Array.from(f.values)));
     summary.saved={keys:slots.map(i=>keys[i]).sort(),fields:Array.from(fields,f=>f.field),
       components:columns.SPComp,v1:columns.SP1,v2:columns.SP2};
   }
   records[key]={labels:r.values,aliases:delta,disagreement:error,
     coordinates:t.embedding,degrees:t.degrees,groups:t.groups,isolates:t.isolates,
     full:t.minimum,used:m.eigenvalues,ranks:t.ranks,multiplicity:t.multiplicity,residual:t.residual,
     alignment,fit,ncut:m.ncut,ratio:s.ratio,within:m.within};
 }
 if(name==='Spirals'){
   assert.throws(()=>run(spec(cases.knn3,true)),/more non-isolated/);
   const base=spec(cases.mutual3,true);
   assert.throws(()=>run({...base,options:{...base.options,affinity:'gaussian'}}),/K-NN/);
   assert.throws(()=>run({...base,options:{...base.options,singleProjection:1}}),/settings/);
   const basic=run({...base,options:{...base.options,singleProjection:false,modeDetails:false}});
   assert.equal(basic.modes,undefined);
   assert.deepEqual(basic.values,records.mutual3.labels);
 }
 summary[name]={cases:records,fields,fixture:refset.sha256,...engine.metrics()};
}
const result={passed:true,revision:ref.revision,...summary,rejections:3,
  boundary:'No saved axes supplied. The dense solver retains the lowest k modes by default. Projecting a single initial vector can reproduce the iterative solver when it skipped repeated modes. It does not reproduce every historical basis.'};
fs.writeFileSync(require('node:path').join(process.argv[2],'modes79.json'),JSON.stringify(result)+'\n');
console.log('PASS modes79',Object.entries(summary).filter(([,v])=>v.cases).map(([name,v])=>[name,Object.keys(v.cases).length,v.comparisons,v.maxError]));
