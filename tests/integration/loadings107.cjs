// II §6.3.1. Orient components by the book's positive variables.
// Compare Rust double precision to GeoDa's Eigen float SVD and NumPy double.
const assert=require('node:assert/strict');
const {localAnalysis}=require('./local-analysis.cjs');
const ref=require('../reference/loadings107-legacy.json'),partition=require('../reference/partition18-legacy.json');
const engine=localAnalysis(process.argv[2],'ChicagoSDOH',{fixture:ref.sha256,revision:ref.revision});
const {run,check,send,write}=engine,keys=run({model:'data'}).keys;
const pca=(options={})=>({model:'cluster_tool',method:'pca',x:ref.fields,options:{solver:'SVD',transform:'z',...options}});
const reverseComponents=[2,4],correct=pca({reverseComponents});
const {base,flipped,eigen}=check('signs107',{base:pca(),flipped:correct,eigen:pca({reverseComponents,solver:'Eigen'})});
const scores=r=>[r.coordinates.map(a=>a[0]),r.coordinates.map(a=>a[1]),...r.pca.remaining.slice(0,2)];
const selected=scores(flipped);
const errors={cppScore:0,cppLoading:0,doubleLoading:0,eigenScore:0};
const strong=(r,limit)=>r.pca.loadings.slice(0,4).map(v=>ref.fields.filter((_,j)=>Math.abs(v[j])>limit));
assert.deepEqual(strong(flipped,.3),ref.strong);
assert.equal(flipped.pca.kaiser,4);
assert.deepEqual(base.pca.squared,flipped.pca.squared);
assert.deepEqual(base.pca.eigenvalues,flipped.pca.eigenvalues);
// Compare sample-standardized SVD scores with population RMS-scaled Eigen scores.
const rmsScale=Math.sqrt(keys.length/(keys.length-1));
const tails=[];
for(let j=0;j<4;j++){
  const mult=reverseComponents.includes(j+1)?-1:1;
  assert.deepEqual(selected[j],scores(base)[j].map(v=>v*mult));
  const loadings=flipped.pca.loadings[j];
  assert.deepEqual(loadings,base.pca.loadings[j].map(v=>v*mult));
  const err=(k,x,y)=>{errors[k]=Math.max(errors[k],...x.map((v,i)=>Math.abs(v-y[i])))};
  err('cppLoading',loadings,ref.cpp.loadings[j]);
  err('doubleLoading',loadings,ref.double.loadings[j]);
  err('cppScore',selected[j],ref.cpp.scores[j]);
  err('eigenScore',selected[j].map(v=>v*rmsScale),scores(eigen)[j]);
  const sd=Math.sqrt(flipped.pca.eigenvalues[j]);
  const indices=(vals,factor)=>vals.flatMap((v,i)=>factor*v>sd?[i]:[]);
  const hi=indices(selected[j],1),lo=indices(selected[j],-1);
  assert.deepEqual(hi,indices(ref.cpp.scores[j],1));assert.deepEqual(lo,indices(ref.cpp.scores[j],-1));
  tails.push({high:hi.map(i=>keys[i]).sort(),low:lo.map(i=>keys[i]).sort()});
}
assert(errors.cppScore<3e-5&&errors.cppLoading<4e-6&&errors.doubleLoading<1e-12&&errors.eigenScore<1e-10);
const bad=[{reverseComponents:[]},{reverseComponents:[0]},{reverseComponents:[17]},{reverseComponents:[2,2]},
  {reverseComponents:[1.2]},{reverseComponents:[2],reverseComponent:1},{reverseComponents:2}];
for(const v of bad)assert.throws(()=>run(pca(v)),/reverse|reversal/);
const columns=['PC1','PC2','PC3','PC4'];
const slots=keys.flatMap((id,i)=>tails[3].low.includes(id)?[i]:[]);
const brush=send({op:'brush',brush:{owner:107,base:engine.rev,phase:'select',mode:'replace',slots}});
assert.equal(brush.selectedCount,112);
const edited=send({op:'applydata',edit:{components:columns,x:ref.fields,options:correct.options}});
assert.equal(edited.selectedCount,112);
const saved=run({model:'data'}).columns;
columns.forEach((field,i)=>assert.deepEqual(saved[field],selected[i]));
const {clusters}=check('loadings107',{clusters:{model:'kmeans',x:columns,k:8,seed:1,
  options:{components:0,transform:'zscore',init:'kmeans++',distance:'euclidean',starts:150,iterations:1000,bound:0,boundField:'',elbow:false}}});
assert.deepEqual(clusters.labels,partition.cases.default.labels);
write('loadings107',{fixture:ref.sha256,fields:ref.fields,errors,threshold:strong(flipped,.3),relaxed:strong(flipped,.29),
  tails,rejected:bad.length,kaiser:flipped.pca.kaiser,proportion:flipped.pca.proportion.slice(0,4),
  loadings:flipped.pca.loadings.slice(0,4),clusters:clusters.labels,ratio:clusters.ratio,
  boundary:'PC2 and PC4 are reversed for the chapter. The full precision magnitudes for EP_UNINSUR and EP_NOVEH on PC2 are less than .30. Eigen float and double SVD may have opposite signs before orientation.'});
