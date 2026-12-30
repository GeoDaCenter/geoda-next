async function regressionIsolates({call,toolbar,menu,save,reopen}){
  const wait=async f=>{
    for(let i=0;i<400;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ItalyBanks');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  await call('geoda_weights',{epoch,name:'ItalyBands524',action:'create',kind:'band',idField:'idd',
    fields:['COORD_X','COORD_Y'],threshold:50000});
  const fields=['XKM','YKM'];
  const {view}=await call('geoda_view_open',{epoch,kind:'regression',fields,weights:'active',
    estimator:'ols',coefficientMatrix:true,predictions:true});
  const {summary:r,id}=view;
  const near=(a,b,delta)=>{if(!Number.isFinite(a)||Math.abs(a-b)>delta)throw Error(a+' != '+b)};
  if(r.n!==261||r.isolates!==6||r.df!==259||r.vm?.length!==2)throw Error(JSON.stringify(r).slice(0,450));
  near(r.beta[0],3127.374603811597,1e-8);near(r.beta[1],-.4835253255279194,1e-10);
  near(r.r2,.531645,5e-7);near(r.aic,3307.59,.005);
  const tests=Object.fromEntries(r.diagnostics.map(d=>[d.id,d]));
  near(tests.moran.value,.9344174678061985,1e-8);
  const expected={moran:28.6518,lmlag:222.4248,rlmlag:2.3000,lmerr:712.4215,rlmerr:492.2967,sarma:714.7215};
  for(const [name,v] of Object.entries(expected))near(tests[name].stat,v,.00006);
  const first=await call('geoda_regression_rows',{epoch,id,run:1,limit:1});
  if(!first.reportText.includes(menu?'保留孤立点':'Isolates retained')||!first.reportText.includes('I = 0.9344175')||
    !first.reportText.includes('z = '+Number(tests.moran.stat.toPrecision(7)))||!first.reportText.includes('ItalyBands524'))throw Error(first.reportText.slice(0,1900));
  const find=async()=>(await state()).windows.find(w=>w.kind==='regression'&&w.ready);
  if(await call('geoda_view_update',{epoch,id,estimator:'lag'}).then(()=>true,()=>false)||
    (await find()).summary.model!=='ols')throw Error('ML must retain its own weight validation');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  const restored=await wait(find);
  epoch=(await state()).epoch;
  if(restored.summary.isolates!==6||restored.summary.diagnostics.find(d=>d.id==='moran').value!==tests.moran.value)
    throw Error('Lost graph on restore');
  epoch=(await call('geoda_regression_save',{epoch,id:restored.id,fitted:'OLS_PREDIC',residuals:'OLS_RESIDU'})).epoch;
  let saved=0;
  for(const offset of [0,200]){
    const {rows}=await call('geoda_table_read',{epoch,fields:[...fields,'OLS_PREDIC','OLS_RESIDU'],offset,limit:200});
    for(const {values:[y,x,p,e]} of rows){
      near(p,3127.374603811597-.4835253255279194*x,1e-8);
      near(p+e,y,1e-10);
      saved++;
    }
  }
  if(saved!==261)throw Error('Incomplete write');
  return {n:r.n,isolates:r.isolates,saved,I:tests.moran.value,z:tests.moran.stat,tests:expected};
}
module.exports={regressionIsolates};
