// II §§2.3.1.2, 2.3.2.2–4. Compute scores from observed rows, check every
// loading via Pearson coefficients and reconstruct the covariance matrix.
const assert=require('node:assert/strict');
const {localAnalysis}=require('./local-analysis.cjs');
const {x}=require('./italy-banks.cjs');
const {reportText,scoreSteps,summarizeInput}=require('../../apps/shared/pca-report.ts');
const fixture='77c871de2c8d790cc02b96f516694b1fa76a8bc8f188fc70f637d8b460f8a168';
const engine=localAnalysis(process.argv[2],'ItalyBanks',{fixture});
const {check,rows,write,send}=engine;
const columns=Object.fromEntries(x.map(field=>[field,rows.map(row=>row[field])]));
const stats=summarizeInput(columns,x);
const specs={};
for(const solver of ['SVD','Eigen'])for(const transform of ['z','center']){
  specs[solver+'-'+transform]={model:'cluster_tool',method:'pca',x,options:{solver,transform}};
}
const result=check('loading35',specs);
const sum=a=>a.reduce((s,num)=>s+num,0);
const avg=a=>sum(a)/a.length;
const centered=a=>{const mean=avg(a);return a.map(v=>v-mean)};
const dot=(a,b)=>sum(a.map((z,i)=>z*b[i]));
const r2=(a,b)=>dot(a,b)**2/(dot(a,a)*dot(b,b));
const close=(a,b,tol=1e-10)=>assert(Math.abs(a-b)<tol,a+' vs '+b);
let reconstructed=0,coefficients=0,maxScoreError=0;
const fits={};
for(const [name,r] of Object.entries(result)){
  const {options}=specs[name],{transform}=options;
  const f=r.pca;
  const text=reportText(x,f,options);
  const lines=text.split('\n');
  assert.equal(lines.filter(line=>line.startsWith('Variable\tPC1\t')).length,3);
  for(const row of x)assert.equal(lines.filter(line=>line.startsWith(row+'\t')).length,2);
  for(const [i,field] of x.entries()){
    const variable=centered(columns[field]);
    for(const [j,other] of x.entries()){
      const y=centered(columns[other]);
      const covariance=dot(variable,y)/(transform==='z'||options.solver==='Eigen'?Math.sqrt(dot(variable,variable)*dot(y,y)):rows.length-1);
      const spectral=sum(f.loadings.map((v,k)=>v[i]*v[j]*f.eigenvalues[k]));
      close(covariance,spectral,1e-9);
      const score=centered(j<2?r.coordinates.map(row=>row[j]):f.remaining[j-2]);
      close(r2(variable,score),f.squared[j][i]);
      coefficients++;
    }
    for(let row=0;row<rows.length;row++){
      const part=scoreSteps(columns,stats,r,transform,i,row);
      const flipped=scoreSteps(columns,stats,r,transform,i,row,true);
      close(part.score,part.sum);
      close(part.sum,-flipped.sum);
      assert.deepEqual(part.rows.map(v=>v.r2),flipped.rows.map(v=>v.r2));
      maxScoreError=Math.max(maxScoreError,Math.abs(part.score-part.sum));
      reconstructed++;
    }
  }
  const ranked=f.squared.slice(0,2).map(v=>x.map((field,i)=>[field,v[i]]).sort((a,b)=>b[1]-a[1]).slice(0,3));
  if(transform==='z'){
    const scale=options.solver==='Eigen'?Math.sqrt(261/260):1;
    close(r.coordinates[0][0],2.2624*scale,5e-5);close(r.coordinates[1][0],1.1769*scale,5e-5);
    const expected=[{INTR_13:.617,EQLN_13:.573,CAPRAT13:.518},{NPL_13:.526,Z_13:.311}];
    for(const [i,exp] of expected.entries())for(const [field,value] of Object.entries(exp))close(f.squared[i][x.indexOf(field)],value,.00051);
    assert.deepEqual(ranked[1].map(p=>p[0]),['NPL_13','LLP_13','Z_13']);
  }
  fits[name]={first:r.coordinates.slice(0,2),ranked,lines:lines.length};
}
const picked=send({op:'brush',brush:{owner:35,base:engine.rev,phase:'select',mode:'replace',slots:[1]}});
assert.equal(sum(picked.bins),1);
write('loading35',{chapter:'https://lanselin.github.io/introbook_vol2/principal-components.html',fixture,
  rows:rows.length,reconstructed,coefficients,maxScoreError,fits,selected:1,
  boundary:'Both methods use a positive first significant coefficient. Published signs can vary by component. PC2 also has LLP at 36.1%, between NPL and Z. Text export verified before host file dialogs.'});
