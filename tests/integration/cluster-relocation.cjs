// Vol II §§6.2.1–3, 6.3.4.3. Book seven-point example and Chicago sensitivity.
const assert=require('node:assert/strict');
const {localAnalysis}=require('./local-analysis.cjs');
const ref=require('../reference/seven34-legacy.json');
const engine=localAnalysis(process.argv[2],'SevenPoints',{fixture:ref.sha256,revision:ref.revision});
const {rows,run,check,write,send}=engine;
const spec=(patch={})=>({model:'kmeans',x:['X','Y'],k:2,seed:12345,
  options:{init:'kmeans++',distance:'euclidean',transform:'raw',starts:1,iterations:100,explain:true,...patch}});
const recipes={manual:spec({seedRows:[3,6]}),plus:spec(),limited:spec({seedRows:[3,6],iterations:1})};

for(const patch of [{seedRows:[3,3]},{seedRows:[4,10]},{seedRows:[6]},{starts:2},{iterations:101},{init:'random'},
  {distance:'manhattan'},{elbow:true},{explain:false,seedRows:[2,3]}])assert.throws(()=>run(spec(patch)));
const result=check('relocate44',recipes);
const {manual,plus,limited}=result;
const close=(a,b,eps=1e-11)=>assert(Math.abs(a-b)<eps,a+' vs '+b);
const expected=[30.9,22.66666666666667,15.333333333333334,15.333333333333334];
const {steps}=manual.relocation;
assert.deepEqual(steps.map(s=>s.moved),[[],[4],[3],[]]);
assert.deepEqual(steps.map(s=>s.sizes),[[5,2],[4,3],[3,4],[3,4]]);
assert.deepEqual(steps.map(s=>+s.ratio.toFixed(2)),[.50,.64,.75,.75]);
close(manual.total,62.286,.0005);
steps.forEach((s,i)=>close(s.within,expected[i]));
assert(limited.converged===false&&limited.relocation.steps.length===2);
assert.deepEqual(limited.relocation.steps,steps.slice(0,2));
assert.deepEqual(plus.relocation.seeds,[2,5]);
assert.deepEqual(plus.relocation.draws.map(d=>d.draws),[1,2]);
for(const r of [manual,plus]){
  r.relocation.steps.forEach(s=>{
    const errors=s.distances.map((ds,i)=>{
      const g=s.labels[i],{X,Y}=rows[i];
      close(Math.min(...ds),ds[g]);
      const error=(X-s.next[g][0])**2+(Y-s.next[g][1])**2;
      close(s.errors[i],error);
      return error;
    });
    close(errors.reduce((s,x)=>s+x),s.within);
    close(s.ratio,1-s.within/r.total);
  });
  close(r.within,r.relocation.steps.at(-1).within);
}
const squaredDistances=rows.map(({X,Y})=>(X-4)**2+(Y-5)**2);
plus.relocation.draws[1].probabilities.forEach((p,i)=>close(p,squaredDistances[i]/squaredDistances.reduce((s,x)=>s+x)));
const selected=steps[1].moved;
const picked=send({op:'brush',brush:{owner:44,base:engine.rev,phase:'select',mode:'replace',slots:selected}});
assert.equal(picked.bins.reduce((s,v)=>s+v,0),1);
const legacy=require('../reference/sensitivity44-legacy.json');
const chicago=localAnalysis(process.argv[2],'ChicagoSDOH',{fixture:legacy.sha256,revision:legacy.revision});
const variants=['zscore','raw','demean','mad','range','adjust'];
const fits=Object.fromEntries(variants.map(transform=>[transform,
  {model:'kmeans',k:8,seed:1,x:legacy.fields,options:{init:'kmeans++',distance:'euclidean',transform,
     starts:150,iterations:1000,components:4,elbow:transform==='zscore'}}]));
assert.throws(()=>chicago.run({...fits.zscore,options:{...fits.zscore.options,iterations:100,starts:1,explain:true,elbow:false}}),/32 rows/);
const answers=chicago.check('sensitivity44',fits);
const cases={};
for(const [name,r] of Object.entries(answers)){
  const ref=legacy.cases[name];
  close(r.within,ref.within,1e-7);
  close(r.ratio,ref.ratio,1e-9);
  assert.deepEqual(r.labels,ref.labels);
  cases[name]={ratio:r.ratio,within:r.within,sizes:r.sizes,labels:r.labels};
}
const {elbow}=answers.zscore;
for(const p of elbow){
  if(p.k===1){close(p.within,3160);continue;}
  const ref=legacy.cases[p.k===8?'zscore':'k'+p.k];
  close(p.within,ref.within,1e-7);
  close(p.ratio,ref.ratio,1e-9);
}
chicago.write('sensitivity44',{fixture:legacy.sha256,rows:791,cases,elbow,
  boundary:'Chicago PCA uses the original 16 variables followed by four scores. NumPy recomputes transforms for the original C++ K-means engine. Different transforms define different criteria.'});
write('relocate44',{fixture:ref.sha256,total:manual.total,manual:manual.relocation,plus:plus.relocation,limited:limited.relocation,
  selected:selected.map(i=>String(i+1)),chapters:['the-k-means-algorithm','implementation-4'].map(s=>'https://lanselin.github.io/introbook_vol2/'+s+'.html'),
  boundary:'The book uses manual seeds 4 and 7. KMeans++ draws are separate, using the original generator and one initialization. The worksheet keeps seed order even though final cluster labels use descending size.'});
