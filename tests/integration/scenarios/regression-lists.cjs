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
    const pick=async field=>{
      const list=q('#reg-vars');list.value=field;list.dispatchEvent(new Event('change',{bubbles:true}));
      await tick();
      list.selectedOptions[0].dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));await tick();
    };
    for(let i=0;i<220&&!q('#reg-vars');i++)await tick();
    const after=field=>{
      const list=Array.from(q('#reg-vars').options,o=>o.value);
      const i=list.indexOf(field);
      if(i<0)throw Error(field);
      return list[i+1]??list[i-1];
    };
    if(!q('#reg-weights').disabled||!q('#reg-manager').disabled)throw Error('Initial weights');
    await pick('ppov_20');
    const next=after('ALTID');
    await pick('ALTID');
    if(q('#reg-vars').value!==next)throw Error('Candidate '+q('#reg-vars').value);
    await click('#reg-weighted');
    await click('input[value=lag]');
    await click('#reg-none');
    if(!q('#reg-weighted').checked||!q('#reg-weighted').disabled||!q('input[value=lag]').checked||
      !q('#reg-weights').disabled||!q('#reg-manager').disabled||!q('#reg-run').disabled||
      Array.from(q('#reg-vars').options).at(-1).value!=='ALTID')throw Error('Lost draft');
    if(q('#reg-vars').value!==next)throw Error('Lost candidate focus');
    const list=q('#reg-vars'),following=after('ppov_10');
    list.value='ppov_10';list.dispatchEvent(new Event('change',{bubbles:true}));await tick();
    await click('#reg-add');
    if(q('#reg-x').value!=='ppov_10'||q('#reg-vars').value!==following||!q('input[value=lag]').checked||
      q('#reg-weights').value!=='active'||q('#reg-weights').disabled||!q('[data-reg-flag=whiteTest]').disabled)
      throw Error('Restoring lag '+q('#reg-weights').value);
    await click('#reg-run');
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
