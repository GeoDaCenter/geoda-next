// Compare with the two classic ChicagoCCA reports, allowing for an axis sign.
async function eigenScore({toolbar,call,drive,capture,menu}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const fields=['TOT_POP','WHITE','UNEMP'];
  const close=(x,y,t=1e-10)=>{
    if(!(Math.abs(x-y)<=t*Math.max(1,Math.abs(y))))throw Error(x+' vs '+y);
  };
  let id;
  const results={};
  for(const [solver,standardization,expected] of [
    ['SVD','raw',[2.06537e9,1.19927e8,291762]],
    ['Eigen','raw',[2.45198,.525635,.0223872]],
    ['SVD','z',[1.91183,1.02595,.0622156]],
    ['Eigen','z',[1.91183,1.02595,.0622156]]
  ]){
    const {view}=await (id?call('geoda_view_update',{epoch,id,solver,standardization}):
      call('geoda_view_open',{epoch,kind:'pca',fields,solver,standardization}));
    id=view.id;
    const {divisor,loadings,squared,eigenvalues,kaiser,recommended,reaches95,scales}=view.summary;
    close(divisor,solver==='Eigen'?77:76);
    expected.forEach((value,j)=>close(eigenvalues[j],value,1e-5));
    const {rows}=await call('geoda_analysis_rows',{epoch,id,limit:77});
    if(rows.length!==77)throw Error('rows');
    const scores=rows.map(r=>r.coordinates[0]);
    close(scores.reduce((sum,v)=>sum+v*v,0)/divisor,eigenvalues[0]);
    if(standardization==='z'){
      if(kaiser!==2||recommended!==1||reaches95!==2)throw Error('Retention');
      [.712042,.538785,.45023].forEach((v,j)=>close(Math.abs(loadings[0][j]),v,1e-5));
      [.969306,.554983,.387541].forEach((v,j)=>close(squared[0][j],v,1e-5));
      if(solver==='Eigen'){
        scores.forEach((v,i)=>close(v,results.SVDz.scores[i]*Math.sqrt(77/76)));
        scales.forEach((v,i)=>close(v,results.SVDz.scales[i]*Math.sqrt(76/77)));
      }
    }
    results[solver+standardization]={divisor,eigenvalues,scores,scales};
  }
  await drive('study',async()=>{
    const q=s=>document.querySelector(s);
    const wait=async f=>{for(let i=0;i<240;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
    await wait(()=>q('[data-pca-divisor="77"]')&&q('[data-pca-transform]').value==='z');
    q('[data-pca-summary]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await wait(()=>q('[data-summary-preview]'));
    q('[data-summary-preview]').click();
    await wait(()=>q('[data-pca-summary] textarea'));
    const value=q('[data-pca-summary] textarea').value;
    for(const key of ['TOT_POP','UNEMP','WHITE',...(window.study?['除数: 77','Kaiser 准则: 2','特征值']:['Divisor: 77','Kaiser criterion: 2','Eigenvalues'])])
      if(!value.includes(key))throw Error(value.slice(0,260));
    q('[data-pca-summary] textarea').scrollIntoView({block:'center'});
  },'eigenScore256');
  if(capture)await capture('eigen-z');
  const saved=await call('geoda_pca_save',{epoch,id,indices:[1],fields:['EIGEN_Z']});
  const table=await call('geoda_table_read',{epoch:saved.epoch,fields:['EIGEN_Z'],limit:77});
  if(table.rows.length!==77)throw Error('saved length');
  table.rows.forEach((row,i)=>close(row.values[0],results.Eigenz.scores[i]));
  return Object.fromEntries(Object.entries(results).map(([k,v])=>[k,{...v,scores:v.scores.slice(0,2)}]));
}
module.exports={eigenScore};
