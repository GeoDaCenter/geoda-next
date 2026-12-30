async function regressionPeriods({call,toolbar,menu,drive,capture,save,reopen}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<420;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  const kind='regression',fields=['p_PHA20','p_PHA10'];
  await call('geoda_time_group',{epoch,name:'p_PHA',fields:['p_PHA00','','p_PHA10','p_PHA20'],labels:['2000','2005','2010','2020']});
  await toolbar(()=>document.querySelector('[data-tool=regression]').click());
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=regression] '+s);
    const wait=async f=>{
      for(let i=0;i<260;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('[role=alert]')?.textContent);
    };
    await wait(()=>q('#reg-vars'));
    const names=()=>Array.from(q('#reg-vars').options).filter(o=>o.textContent.startsWith('p_PHA (')).map(o=>o.textContent);
    if(names().join()!=='p_PHA (2000),p_PHA (2010),p_PHA (2020)')throw Error('Order '+names());
    const add=field=>q('#reg-vars option[value='+field+']').dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));
    add('p_PHA20');await wait(()=>q('#reg-dependent').value==='p_PHA (2020)');
    add('p_PHA10');await wait(()=>q('#reg-x option')?.textContent==='p_PHA (2010)');
    q('#reg-drop').click();await wait(()=>names().length===2);
    const vars=q('#reg-vars');
    vars.value='p_PHA10';vars.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>vars.value==='p_PHA10');
    q('#reg-add').click();
    await wait(()=>q('#reg-x option')?.value==='p_PHA10');
    q('[data-reg-flag=coefficientMatrix]').click();
    q('#reg-run').click();
    await wait(()=>q('#reg-table:enabled'));
  },'regressionPeriods431');
  const current=async()=> (await state()).windows.find(w=>w.kind===kind&&w.ready);
  const fit=await wait(current);
  const r=fit.summary;
  const near=(x,y,tol)=>{if(!(Math.abs(x-y)<tol))throw Error(x+' vs '+y)};
  near(r.r2,.024698,5e-7);near(r.f,14.3836,5e-5);near(r.beta[0],70.9664,5e-5);near(r.beta[1],.0899919,5e-8);
  const check=w=>{
    if(w.fields.join()!==fields.join()||w.summary.names[1]!==fields[1]||w.summary.inputLabels.join()!=='p_PHA (2020),p_PHA (2010)'||
      w.summary.coefficientLabels[1]!=='p_PHA (2010)')throw Error('Labels '+JSON.stringify(w.summary.inputLabels));
  };
  check(fit);
  const report=await wait(async()=> (await state()).windows.find(w=>w.role==='regressionReport'&&w.ready));
  const {reportText}=await call('geoda_regression_rows',{epoch,id:fit.id,report:true,limit:1});
  if(!reportText.includes('p_PHA (2020)')||reportText.split('p_PHA (2010)').length<4||reportText.includes('p_PHA10'))throw Error(reportText.slice(0,400));
  if(capture)await capture('periods','[data-regression-report] pre');
  await call('geoda_view_close',{epoch,id:report.id});
  await call('geoda_time_seek',{epoch,index:2});
  check(await current());
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  const restored=await wait(current);
  check(restored);
  const lag=(await call('geoda_view_update',{epoch:(await state()).epoch,id:restored.id,estimator:'lag',weights:'queen'})).view;
  if(lag.summary.coefficientLabels.at(-1)!=='W_p_PHA (2020)'||lag.summary.names.at(-1)!=='W_p_PHA20')throw Error('Lag');
  return {labels:r.inputLabels,r2:r.r2,beta:r.beta,lag:lag.summary.coefficientLabels};
}
module.exports={regressionPeriods};
