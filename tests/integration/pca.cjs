const assert=require('node:assert/strict');
const {writeFileSync}=require('node:fs');
const {join}=require('node:path');
const {exercise,geo,hash,x}=require('./italy-banks.cjs');
const specs=Object.fromEntries(['SVD','Eigen'].map(solver=>[solver,{model:'cluster_tool',method:'pca',
  x, options:{solver,transform:'z'}}]));
const {initial,epoch,rev,send,native,w}=exercise(specs);
function close(a,b,tol){assert(Number.isFinite(a) && Math.abs(a-b)<tol,a+' vs '+b)}
const summary={source:'https://lanselin.github.io/introbook_vol2/principal-components.html',
    features:261,fields:x,sha256:hash(geo),solvers:{}};
for (const [solver,spec] of Object.entries(specs)) {
  const {result}=send({op:'study',epoch,spec});
  assert.deepEqual(result,native[solver],solver+' full Native / Wasm result');
  const {pca,values}=result;
  close(pca.eigenvalues[0],2.98675,5e-6);
  assert.equal(pca.divisor,solver==='Eigen'?261:260);
  const scale=Math.sqrt(pca.divisor/260);
  close(values[0],2.2624*scale,5e-5);
  close(values[1],1.1769*scale,5e-5);
  close(pca.proportion[1],0.1763,5e-5);
  assert.equal(pca.recommended,7);
  assert.equal(pca.kaiser,3);
  assert.equal(pca.reaches95,8);
  assert(pca.cumulative[6]<.95 && pca.cumulative[7]>.95);
  for (let i=0;i<10;i++){
    close(pca.eigenvalues[i],native.SVD.pca.eigenvalues[i],1e-11);
    close(pca.squared.reduce((s,v)=>s+v[i],0),1,1e-11);
  }
  summary.solvers[solver]={divisor:pca.divisor,fullResultSHA256:hash(JSON.stringify(result)),firstRows:values.slice(0,2),
    eigenvalues:pca.eigenvalues,cumulative:pca.cumulative,kaiser:pca.kaiser,
    recommended:pca.recommended,reaches95:pca.reaches95};
}
const pick=send({op:'brush',epoch,brush:{owner:1,base:rev,phase:'select',mode:'replace',slots:[0,1,260]}});
assert.equal(pick.selectedCount,3);
const components=Array.from({length:7},(_,i)=>'PC'+(i+1));
const edit={components,x,options:specs.SVD.options};
assert.throws(()=>send({op:'applydata',epoch,edit:{...edit,components:['PC1','ID']}}),/unique/);
const saved=send({op:'applydata',epoch,edit});
assert.equal(saved.selectedCount,3);
assert.throws(()=>send({op:'applydata',epoch,edit}),/StaleEpoch/);
const project=Buffer.from(send({op:'save',epoch:saved.epoch}).text);
const restored=send({op:'open',format:'project',name:'Banks',sizes:[project.length,0,0,0]},project);
const {columns}=send({op:'study',epoch:restored.epoch,spec:{model:'data'}}).result;
assert.equal(restored.selectedCount,3);
assert.deepEqual([...new Uint32Array(w.memory.buffer,w.selected_slots_ptr(),w.selected_slots_len())],[0,1,260]);
for (const [i,name] of components.entries()) {
  assert.deepEqual(columns[name],i<2?native.SVD.coordinates.map(pair=>pair[i]):native.SVD.pca.remaining[i-2]);
}
const report={...summary,passed:true,saveRestore:{columns:components,selectedSlots:[0,1,260]},nativeWasmIdentical:true};
if(process.argv[2]) writeFileSync(join(process.argv[2],'pca17.json'),JSON.stringify(report,null,2)+'\n');
console.log('PASS Italy Banks 261 rows, 10 variables, SVD / Eigen, Native / Wasm, 7 saved scores, selection and rollback');
