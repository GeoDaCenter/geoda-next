async function classicFit({menu,toolbar,call,drive,capture,save,reopen}){
  const wait=async(f,label)=>{
    for(let i=0;i<410;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('classicFit: '+(label||f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  const kind='regression';
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  await toolbar(()=>document.querySelector('[data-tool=regression]').click());
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=regression] '+s);
    const wait=async f=>{
      for(let i=0;i<410;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('[role=alert]')?.textContent);
    };
    const tick=()=>new Promise(r=>setTimeout(r,24));
    const click=async s=>{if(!q(s)||q(s).disabled)throw Error(s);q(s).click();await tick()};
    const variable=name=>click('[data-field="'+name+'"]');
    await wait(()=>q('#model-x'));
    if(!q('#model-run').disabled||q('#reg-table'))throw Error('Initial state');
    await variable('ppov_20');
    if(q('#model-y').value!=='ppov_20'||!q('#model-run').disabled)throw Error('Y');
    const fields=q('#model-x').querySelectorAll('[data-candidate]:enabled');
    for(const el of [...fields].slice(0,16))await variable(el.value);
    if(!fields[16].disabled||q('.md-tags').childElementCount!==16)throw Error('Limit');
    await click('#model-x [data-clear-variables]');
    await variable('ALTID');
    await click('[data-remove=ALTID]');
    if(q('[data-term]'))throw Error('Remove');
    await variable('ALTID');
    await click('[data-field=peduc_20]');
    await click('.md-report-options summary');
    for(const k of ['whiteTest','predictions','coefficientMatrix'])await click('[data-reg-flag='+k+']');
    await click('#reg-manager');
    await click('[data-quick-model=lag]');
    if(q('[data-reg-flag=whiteTest]')||!q('#model-run').disabled)throw Error('Lag White or no weights');
    await click('[data-quick-model=error]');
    await click('[data-quick-model=ols]');
    if(!q('[data-reg-flag=whiteTest]').checked)throw Error('OLS settings');
    await click('#model-run');
    await wait(()=>q('#reg-table:enabled'));
    await click('[data-report]');
  },'classicFit203');
  const find=async()=>(await state()).windows.find(w=>w.kind===kind&&w.ready);
  const peer=async()=>(await state()).windows.find(w=>w.role==='regressionReport'&&w.ready);
  await wait(peer,'report');
  const manager=(await state()).windows.find(w=>w.kind==='weights22');
  if(!manager)throw Error('Open Weights Manager');
  await call('geoda_view_close',{epoch,id:manager.id});
  const {id,summary:r}=await find();
  const near=(a,b,d=.00001)=>{if(!(Math.abs(a-b)<d))throw Error(a+' != '+b)};
  near(r.r2,.490865);near(r.adjusted_r2,.489069);near(r.aic,4542.44,.01);
  near(r.mean,77.3249,.0001);near(r.sd,18.1364,.0001);near(r.f,273.326,.001);
  near(r.beta[0],30.6972,.0001);near(r.beta[1],.008405,.000001);near(r.beta[2],1.12254);
  near(r.vm[0][0],4.401083);near(r.vm[0][2],-.088003);
  near(r.diagnostics.find(d=>d.id==='white').stat,126.2638,.0001);
  const result=await call('geoda_regression_rows',{epoch,id,limit:2});
  near(result.rows[0].fitted,82.64481);near(result.rows[0].residual,10.95519);
  if(capture){await capture('ols','[data-regression-report] pre');await capture('variables','#reg-file')}
  await call('geoda_view_close',{epoch,id:(await peer()).id});
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=regression] '+s);
    const click=async s=>{q(s).click();await new Promise(r=>setTimeout(r,30))};
    await click('#reg-table');
    if(q('[data-output=fitted]').value!=='OLS_PREDIC'||q('[data-output=residuals]').value!=='OLS_RESIDU'||q('[data-output=pred_error]'))throw Error('Output names');
    await click('[data-reg-save] footer button');
    await click('#model-x [data-clear-variables]');
    if(!q('#reg-table').disabled||q('#reg-file').disabled)throw Error('Old model');
    await click('#model-reset');
    if(q('#reg-file')||q('#model-y').value||q('[data-reg-flag=whiteTest]').checked||!q('[data-reg-flag=predictions]').checked)throw Error('Reset');
  },'classicFit203');
  await wait(async()=>!await find(),'invalidated');
  await call('geoda_view_close',{epoch,id});
  const fields=['ppov_20','ALTID','peduc_20'];
  const open=async opts=>(await call('geoda_view_open',{epoch,kind,fields,...opts})).view;
  const lag=await open({estimator:'lag',weights:'queen',coefficientMatrix:true});
  if(lag.summary.vm.length!==4||lag.summary.beta.length!==4)throw Error('Lag fit');
  const first=(await call('geoda_regression_rows',{epoch,id:lag.id,limit:1})).rows[0];
  near(first.fitted+first.predictionError,93.6);
  near(lag.summary.beta.at(-1),.560921,.000005);near(lag.summary.r2,.659485);
  near(first.fitted,84.28339,.001);near(first.residual,6.76380,.001);
  for(const patch of [{weights:'none'},{whiteTest:true},{fields:['ppov_20','ppov_20']}]){
    let blocked=false;
    try{await call('geoda_view_update',{epoch,id:lag.id,...patch})}catch{blocked=true}
    if(!blocked||(await find()).summary.model!=='lag')throw Error('Invalid update');
  }
  const err=(await call('geoda_view_update',{epoch,id:lag.id,estimator:'error'})).view;
  near(err.summary.beta.at(-1),.721112,.000005);near(err.summary.r2,.700630);
  near(err.summary.loglik,-2150.480892,.001);
  if(err.summary.model!=='error'||err.summary.vm.length!==4)throw Error('Spatial error');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));

  await wait(find,'restore');
  const w=await find(),version=(await state()).epoch;
  near(w.summary.beta.at(-1),err.summary.beta.at(-1));
  const saveResults=o=>call('geoda_regression_save',{epoch:version,id:w.id,...o});
  let rejected=false;
  try{await saveResults({fitted:'ALTID'})}catch{rejected=true}
  if(!rejected)throw Error('Duplicate column');
  const saved=await saveResults({fitted:'ERR_PREDIC',residuals:'ERR_RESIDU',pred_error:'ERR_PRDERR'});
  const page=await call('geoda_table_read',{epoch:saved.epoch,fields:['ppov_20',...saved.fields],limit:200});
  for(const offset of [200,400])page.rows.push(...(await call('geoda_table_read',{epoch:saved.epoch,fields:['ppov_20',...saved.fields],offset,limit:200})).rows);
  if(page.rows.length!==570)throw Error('Saved rows');
  near(page.rows[0].values[1],84.83662,.001);near(page.rows[0].values[2],7.26344,.001);
  for(const {values:[y,pred,res,e]} of page.rows)near(y,pred+e);
  if(!page.rows.some(({values:[,,res,e]})=>Math.abs(res-e)>.01))throw Error('Prediction errors and residuals conflated');
  await spregFit({toolbar,call,drive,capture,wait,state,epoch:saved.epoch,near});
  return {n:r.n,r2:r.r2,white:r.diagnostics.find(d=>d.id==='white').stat,rho:lag.summary.beta.at(-1),lambda:err.summary.beta.at(-1),saved:saved.fields};
}
module.exports={classicFit};

// Use the same sample after the classic save, including the newly written fields.
async function spregFit({toolbar,call,drive,capture,wait,state,epoch,near}){
  for(const w of (await state()).windows.filter(w=>w.kind==='regression'||w.role==='regressionReport'))
    await call('geoda_view_close',{epoch,id:w.id});
  await toolbar(()=>document.querySelector('[data-tool=regression]').click());
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=regression] '+s);
    const tick=()=>new Promise(r=>setTimeout(r,25));
    const click=async s=>{if(!q(s)||q(s).disabled)throw Error(s);q(s).click();await tick()};
    const select=async(s,value)=>{
      const el=q(s);
      el.value=value;
      el.dispatchEvent(new Event('change',{bubbles:true}));
      await tick();
      if(el.value!==value)throw Error(s+' '+value);
    };
    const pick=name=>click('[data-field="'+name+'"]');
    for(let i=0;i<220&&!q('#model-x');i++)await tick();
    await pick('ppov_20');
    await pick('ALTID');
    await click('#reg-model');
    if(q('.reg-matches').querySelectorAll('[data-reg-model]').length!==48)throw Error('Model catalog');
    const search=q('.reg-picker input');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(search,'panel_fe');
    search.dispatchEvent(new Event('input',{bubbles:true}));await tick();
    if(q('.reg-matches').querySelectorAll('[data-reg-model]').length!==1)throw Error('Search');
    const frame=q('.md-regression'),form=q('.md-regression form');
    const catalog=[...q('#model-method').options].map(o=>o.value);
    if(catalog.length!==48||new Set(catalog).size!==48)throw Error('Unified model count');
    await click('[data-reg-model=panel_fe]');
    if(q('.md-regression')!==frame||q('.md-regression form')!==form)throw Error('Picker replaced the editor');
    if(q('#model-method').value!=='panel_fe'||q('#model-y').value!=='ppov_20'||!q('#model-x').textContent.includes('ALTID'))throw Error('Panel draft');
    const divider=q('[role=separator]');
    const resize=async key=>{
      divider.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true}));
      await tick();
    };
    const horizontal=divider.getAttribute('aria-orientation')==='horizontal';
    const size=()=>q('.md-regression form').getBoundingClientRect()[horizontal?'height':'width'];
    await resize('Enter');
    const initial=size();
    await resize('Home');
    const min=size();
    await resize(horizontal?'ArrowDown':'ArrowRight');
    if(Math.abs(size()-min-12)>1)throw Error('Settings resize');
    await resize('End');
    if(size()<=min||q('.md-report').clientWidth<1)throw Error('Lost preview');
    await resize('Enter');
    if(Math.abs(size()-initial)>1)throw Error('Settings reset');
    if(!q('#model-run').disabled||!q('.md-required'))throw Error('Missing panel identifiers');
    await select('#model-unit','ALTID');
    await select('#model-time','ALTID');
    if(!q('#model-run').disabled)throw Error('Duplicate identifiers');
    await click('#model-wide');
    await select('#model-wide-y-0','ppov_10');
    await select('#model-wide-x-0-0','ALTID');
    if(!q('#model-run').disabled)throw Error('Duplicate wide column');
    await select('#model-wide-x-0-0','peduc_10');
    await select('#model-preview-period','1');
    if(!q('.md-report').textContent.includes('ppov_10 ~ 1 + peduc_10'))throw Error('Wide preview');
    await click('#model-long');
    await click('#model-wide');
    if(q('#model-run').disabled||q('#model-wide-y-0').value!=='ppov_10')throw Error('Lost period');
    const sizeBefore=size();
    for(const id of catalog){
      await select('#model-method',id);
      if(q('.md-regression form')!==form||q('#model-y').value!=='ppov_20'||!q('[data-term=ALTID]')||
        !q('#model-run')||Math.abs(size()-sizeBefore)>1)throw Error('Model switch '+id);
    }
    await click('[data-quick-model=ols]');
    if(q('.md-regression')!==frame||q('#model-y').value!=='ppov_20'||!q('[data-term=ALTID]'))throw Error('Panel to OLS');
    await select('#model-regimes','peduc_20');
    if(!q('#model-mixed'))throw Error('Regimes');
    await select('#model-regimes','');
    await click('#model-inference');
    if(q('#model-run').disabled)throw Error('OLS defaults');
    await click('#model-moran');
    if(!q('#model-spatial-tests').checked||!q('#model-run').disabled)throw Error('Moran requires weights');
    await click('#model-spatial-tests');
    if(q('#model-moran').checked)throw Error('Moran retained');
    await click('[data-reg-flag=whiteTest]');
    await select('#model-robust','white');
    if(q('[data-reg-flag=whiteTest]').checked||!q('[data-reg-flag=whiteTest]').disabled)throw Error('Incompatible White test');
    await select('#model-robust','');
    await select('#model-weights','queen');
    await click('#model-run');
    for(let i=0;i<400&&!q('#reg-table:enabled');i++)await tick();
    if(!['lmlag','lmerr','rlmlag','rlmerr'].every(id=>q('[data-diagnostic='+id+']')))throw Error('Missing OLS spatial diagnostics');
    if(q('[data-parameters][aria-expanded=false]'))await click('[data-parameters]');
    await click('[data-quick-model=slx]');
    if(!q('#reg-table').disabled)throw Error('Stale OLS results');
    await pick('peduc_20');
    if(form.querySelectorAll('[data-lag]:checked').length!==2)throw Error('Lag all by default');
    await click('[data-lag=ALTID]');
    await pick('ppov_10');
    if(form.querySelectorAll('[data-lag]:checked').length!==1)throw Error('Changed explicit lag selection');
    await click('[data-remove=ppov_10]');
    await click('[data-lag=peduc_20]');
    if(!q('#model-run').disabled)throw Error('Empty SLX');
    await click('[data-lag=peduc_20]');
    await click('[data-quick-model=error]');
    if(q('#model-weights').value!=='queen'||q('.md-tags').childElementCount!==2)throw Error('Lost draft');
    await click('[data-quick-model=slx]');
    if(q('.reg-preview').textContent!=='ppov_20 ~ 1 + ALTID + peduc_20 + W(peduc_20)')throw Error('Preview');
    if(q('.md-regression form')!==form||q('#model-method').value!=='slx'||q('#model-weights').value!=='queen')throw Error('SLX settings');
    if(q('[data-lag=ALTID]').checked||!q('[data-lag=peduc_20]').checked)throw Error('Lost SLX mask');
    await click('#model-run');
    for(let i=0;i<400&&!q('#reg-table:enabled');i++)await tick();
    if(!q('#reg-table:enabled'))throw Error(q('[role=alert]')?.textContent||'SLX fit failed');
    await click('[data-report]');
  },'classicFit203');
  await wait(async()=>(await state()).windows.some(w=>w.role==='regressionReport'&&w.ready),'SLX report');
  const windows=(await state()).windows;
  const {summary,options}=windows.find(w=>w.kind==='regression'&&w.ready);
  if(summary.model!=='slx'||summary.names.join()!=='CONSTANT,ALTID,peduc_20,W_peduc_20'||
    options.spec.options.slx_vars.join()!=='false,true')throw Error('Wrong SLX terms');
  // Independent spreg 1.9.1, row-standardized Queen, slx_vars=[False,True].
  [24.915880507123347,.008812318890795923,.9390147613514799,.3577040178737576]
    .forEach((v,i)=>near(summary.beta[i],v,1e-8));
  if(capture)await capture('spreg','#model-output');
  await call('geoda_view_close',{epoch,id:windows.find(w=>w.role==='regressionReport').id});
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=regression] '+s);
    const click=async s=>{q(s).click();await new Promise(r=>setTimeout(r,35))};
    await click('#reg-table');
    if(q('[data-output=fitted]').value!=='SPR_PREDIC'||q('[data-output=residuals]').value!=='SPR_RESIDU'||q('[data-output=pred_error]'))
      throw Error('Wrong SLX output columns');
    q('[data-commit]').click();
  },'classicFit203');
  await wait(async()=>{
    const next=await state().catch(e=>{if(!/busy|StaleEpoch/i.test(e.message))throw e});
    return next&&next.epoch!==epoch&&next.columns.includes('SPR_RESIDU');
  },'Save SLX results');
  const saved=await call('geoda_table_read',{epoch:(await state()).epoch,fields:['ppov_20','SPR_PREDIC','SPR_RESIDU'],limit:2});
  near(saved.rows[0].values[1],84.14241999,1e-7);
  for(const {values:[y,p,e]} of saved.rows)near(p+e,y);

  const current=(await state()).epoch;
  await toolbar(()=>document.querySelector('[data-tool=regression]').click());
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=regression] '+s);
    const tick=()=>new Promise(r=>setTimeout(r,25));
    const select=async(s,value)=>{
      const el=q(s);el.value=value;el.dispatchEvent(new Event('change',{bubbles:true}));await tick();
    };
    for(let i=0;i<220&&!q('#model-x');i++)await tick();
    for(const name of ['ppov_20','ALTID','peduc_20']){
      q('[data-field="'+name+'"]').click();await tick();
    }
    q('#reg-model').click();await tick();
    q('[data-reg-model=gm_lag]').click();await tick();
    if(!q('#model-ak').checked||!q('#model-run').disabled)throw Error('GM_Lag defaults');
    await select('#model-weights','queen');
    q('#model-run').click();await tick();
    for(let i=0;i<400&&!q('#reg-table:enabled');i++)await tick();
    if(!q('#reg-table:enabled'))throw Error(q('[role=alert]')?.textContent||'GM_Lag fit failed');
    q('[data-report]').click();await tick();
  },'classicFit203');
  await wait(async()=>(await state()).windows.some(w=>w.role==='regressionReport'&&w.ready),'GM_Lag report');
  const lagWindows=(await state()).windows;
  const fit=lagWindows.find(w=>w.summary?.model==='gm_lag');
  near(fit.summary.beta[3],.23161426298057108,1e-8);
  await call('geoda_view_close',{epoch:current,id:lagWindows.find(w=>w.role==='regressionReport').id});
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=regression] '+s);
    q('#reg-table').click();await new Promise(r=>setTimeout(r,35));
    if(q('[data-output=pred_error]').value!=='SPR_PRDERR')throw Error('Missing prediction error');
    for(const name of ['fitted','residuals']){
      const el=q('[data-output='+name+']');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'GM_'+name);
      el.dispatchEvent(new Event('input',{bubbles:true}));
    }
    await new Promise(r=>setTimeout(r,35));
    q('[data-commit]').click();
  },'classicFit203');
  await wait(async()=>{
    const next=await state().catch(e=>{if(!/busy|StaleEpoch/i.test(e.message))throw e});
    return next&&next.epoch!==current&&next.columns.includes('SPR_PRDERR');
  },'Save GM_Lag results');
  const lagRows=await call('geoda_table_read',{epoch:(await state()).epoch,fields:['ppov_20','GM_fitted','GM_residuals','SPR_PRDERR'],limit:2});
  near(lagRows.rows[0].values[1],84.37550442,1e-7);
  for(const {values:[y,p,u,e]} of lagRows.rows){
    near(p+u,y);
    if(Math.abs(u-e)<1e-6)throw Error('Structural residual mistaken for reduced-form prediction error');
  }
}
