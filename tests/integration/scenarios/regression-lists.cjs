async function regressionLists({menu,toolbar,call,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const name='OaxacaQueen473';
  await call('geoda_weights',{epoch,action:'create',kind:'queen',name});
  await toolbar(()=>document.querySelector('[data-tool=regression]').click());
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=regression] '+s);
    const tick=()=>new Promise(r=>setTimeout(r,26));
    const click=async s=>{if(!q(s)||q(s).disabled)throw Error(s);q(s).click();await tick()};
    for(let i=0;i<220&&!q('#model-x');i++)await tick();
    const order=()=>[...q('#model-x').querySelectorAll('[data-field]')].map(b=>b.dataset.field).join();
    await click('[data-y=ppov_20]');
    const original=order();
    await click('[data-field=ALTID]');
    const weights=q('#model-weights');
    weights.value='active';weights.dispatchEvent(new Event('change',{bubbles:true}));await tick();
    await click('[data-quick-model=lag]');
    await click('#model-x [data-clear-variables]');
    if(!q('#model-run').disabled||order()!==original)throw Error('Source order or run state');
    const search=q('#model-x input[type=search]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(search,'PPOV_10');
    search.dispatchEvent(new Event('input',{bubbles:true}));await tick();
    if(order()!=='ppov_10')throw Error('Filter');
    search.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));await tick();
    if(!q('[data-term=ppov_10]')||!q('[data-quick-model=lag][aria-pressed=true]')||
      weights.value!=='active'||!q('.reg-preview').textContent.includes('W(ppov_20)'))throw Error('Lost draft');
    await click('#model-run');
    for(let i=0;i<350&&!q('#reg-table:enabled');i++)await tick();
    if(!q('#reg-table:enabled'))throw Error(q('[role=alert]')?.textContent||'Run failed');
  },'regressionLists473');
  const {windows}=await call('geoda_workspace_state',{});
  const {id,summary:r}=windows.find(w=>w.kind==='regression'&&w.ready);
  const {reportText,total}=await call('geoda_regression_rows',{epoch,id,run:1,limit:1});
  if(total!==570||r.model!=='lag'||!reportText.includes(name))throw Error(reportText.slice(0,360));
  for(const [actual,expected,tolerance] of [[r.r2,.819309,.000001],[r.beta[0],-16.1654,.00005],
    [r.beta[1],.921326,.000001],[r.beta[2],.233896,.000001],[r.loglik,-1975.76,.005],[r.aic,3957.53,.005],
    [r.bic,3970.56,.005],[r.sigma2,59.4344,.00005]])
    if(!(Math.abs(actual-expected)<=tolerance))throw Error(actual+' vs '+expected);
  if(capture)await capture('lag','#reg-table');
  return {total,model:r.model,beta:r.beta,r2:r.r2};
}
module.exports={regressionLists};
