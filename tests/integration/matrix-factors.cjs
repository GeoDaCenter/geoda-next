const assert=require('node:assert/strict');
const {x}=require('./italy-banks.cjs');
const {localAnalysis}=require('./local-analysis.cjs');
const {symmetric2,transform2,factors}=require('../../apps/shared/matrix-factors.ts');
const fixture='77c871de2c8d790cc02b96f516694b1fa76a8bc8f188fc70f637d8b460f8a168';
const {rows,check,write}=localAnalysis(process.argv[2],'ItalyBanks',{fixture});
const columns=Object.fromEntries(x.map(f=>[f,rows.map(row=>row[f])]));
const data={columns,keys:rows.map((_,i)=>i)};
const specs={};
for(const solver of ['SVD','Eigen'])for(const transform of ['z','center'])
  specs[solver+'-'+transform]={model:'cluster_tool',method:'pca',x,options:{solver,transform}};
const reports=check('factors62',specs);
const fits={};
for(const [label,r] of Object.entries(reports)){
  const transform=specs[label].options.transform;
  const model=factors(data,x,r,transform);
  const fit=r.pca;
  let maxResidual=0,maxMatrix=0,maxUnit=0;
  const sums=x.map(()=>0),trace=fit.eigenvalues.reduce((a,b)=>a+b,0);
  for(const i of x.keys()){
    for(const j of x.keys()){
      const {spectral}=model.inspect(0,i,j,x.length);
      maxMatrix=Math.max(maxMatrix,Math.abs(spectral-model.covariance(i,j)));
    }
    const len=fit.loadings[i].reduce((s,e)=>s+e**2,0);
    maxUnit=Math.max(maxUnit,Math.abs(1-len));
    for(const row of rows.keys()){
      const t=model.inspect(row,i,i,x.length);
      maxResidual=Math.max(maxResidual,Math.abs(t.original-t.restored));
      let estimate=0;
      for(const [j,term] of t.terms.entries()){
        assert(term.u!==null);
        estimate+=term.u*term.sigma*term.v;
        sums[j]+=(estimate-t.input)**2;
      }
    }
  }
  assert.equal(fit.divisor,fit.solver==='Eigen'?rows.length:rows.length-1);
  const residuals=sums.map(s=>s/fit.divisor);
  const errors=residuals.map((v,k)=>Math.abs(v-trace*(1-fit.cumulative[k])));
  assert(maxResidual<1e-9&&maxMatrix<1e-9&&maxUnit<1e-12&&Math.max(...errors)<1e-8);
  fits[label]={maxResidual,maxMatrix,maxUnit,residuals,trace,variance:fit.cumulative,reaches95:fit.reaches95,
    lambda:fit.eigenvalues,vectors:fit.loadings};
}
for(const [a,b,d] of [[1,3,2],[0,0,0],[3,0,-2],[1,0,1],[-5,4,2]]){
  const f=symmetric2(a,b,d);
  for(const v of [[1,2],...f.basis]){
    const t=transform2(f,v);
    for(const j of [0,1])assert(Math.abs(t.product[j]-t.spectral[j])<1e-13);
  }
}
assert.throws(()=>symmetric2(NaN,1,2));
const zero=factors({keys:[1,2],columns:{A:[3,3],B:[4,5]}},['A','B'],{
  pca:{loadings:[[0,1],[1,0]],remaining:[],eigenvalues:[.5,0],cumulative:[1,1]},
  coordinates:[[-.5,0],[.5,0]]},'center').inspect(0,0,1,2);
assert.equal(zero.restored,3);
assert.equal(zero.terms[1].u,null);
write('factors62',{rows:rows.length,fixture,x,fits,values:4*rows.length*x.length,products:15});
