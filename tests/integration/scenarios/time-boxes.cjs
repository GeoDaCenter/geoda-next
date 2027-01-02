async function timeBoxes({menu,call,toolbar,drive,capture,save,reopen}){
  const wait=async f=>{
    for(let i=0;i<460;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error('timebox '+f);
  };
  const state=()=>call('geoda_workspace_state',{});
  const current=async()=> (await state()).windows.find(w=>w.kind==='box'&&w.ready);
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  const labels=['2000','2010','2020'];
  for(const name of ['p_P614NS','p_PJOB','p_PHA','p_CAR'])
    await call('geoda_time_group',{epoch,name,fields:labels.map(v=>name+v.slice(-2)),labels});
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  await toolbar(()=>document.querySelector('[data-tool=box]').click());
  const table=await drive('study',async()=>{
    const q=s=>document.querySelector('.d19 '+s);
    const wait=async f=>{
      for(let i=0;i<340;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+document.querySelector('.d19')?.innerText.slice(-400));
    };
    const set=(s,v)=>{const el=q(s);el.value=v;el.dispatchEvent(new Event('change',{bubbles:true}))};
    await wait(()=>q('select[name=startPeriod]'));set('select[name=setting]','p_PJOB');
    await wait(()=>q('select[name=startPeriod]:enabled'));set('select[name=startPeriod]',1);
    q('button[type=submit]').click();
    await wait(()=>q('[data-time-stat=sd]'));
    const table=Array.from(document.querySelectorAll('.d19 [data-time-stat]'),tr=>Array.from(tr.querySelectorAll('td'),td=>+td.textContent));
    const heading=()=>q('h3')?.textContent;
    if(!heading().includes('2000–2020'))throw Error(heading());
    q('canvas').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,button:2,cancelable:true}));
    await wait(()=>q('.lisa-actions:not([hidden])'));
    for(const name of ['Scale Options','Number of Box Plots','Time Variable Options','Hinge'])
      if(!q('[data-submenu="'+name+'"]'))throw Error(name);
    q('[data-submenu="Number of Box Plots"]').click();
    await wait(()=>q('[data-back]'));
    set('[aria-label="Number of Box Plots"]','2');
    await wait(()=>heading().includes('2010–2020')&&q('[data-time-stat=sd]').children.length===3);
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    const cell=q('[data-time-stat=median] td');
    if(getComputedStyle(cell).textAlign!=='center'||q('.d19-time').scrollHeight>q('.d19-time').clientHeight+1||
      [...document.querySelectorAll('.d19-time th')].some(h=>h.scrollWidth>h.clientWidth+1))throw Error('Period statistics layout '+JSON.stringify([getComputedStyle(cell).textAlign,q('.d19-time').scrollHeight,q('.d19-time').clientHeight,...[...document.querySelectorAll('.d19-time th')].map(h=>[h.textContent,h.scrollWidth,h.clientWidth])]));
    return table;
  },'timeBoxes240');
  const expected=[[7.2727,5.995,13.1268],[83.6272,72.9358,73.5338],[37.1004,35.512,39.5647],
    [43.1461,41.4742,46.8921],[48.4855,47.8147,55.3763],[11.3851,12.3027,15.8117],
    [42.9875,41.2709,46.8472],[10.3648,9.415,11.3318]];
  if(table.length!==8||table.some((row,i)=>row.length!==3||row.some((v,j)=>Math.abs(v-expected[i][j])>.000051)))throw Error(JSON.stringify(table));
  if(capture)await capture('two-periods','.d19[data-explore=box]');
  const w=await wait(async()=>{const v=await current();return v?.summary?.periods?.length===2&&v});
  if(w.summary.period!==1||w.options.sync||w.summary.periods.map(p=>p.label).join()!=='2010,2020')throw Error(JSON.stringify(w));
  const update=async o=>(await call('geoda_view_update',{epoch,id:w.id,...o})).view;
  const one=await update({count:1,hinge:3,fixed:false});
  if(one.summary.periods.length!==1||one.summary.periods[0].label!=='2010'||one.summary.legend[2].count!==0)throw Error(JSON.stringify(one));
  const all=await update({fields:['p_P614NS20'],count:0,hinge:1.5,fixed:true});
  if(all.summary.periods.map(p=>p.upperCount).join()!=='16,13,22')throw Error(JSON.stringify(all));
  const sel=await call('geoda_class_select',{epoch,id:w.id,mode:'replace',revision:(await state()).revision,categories:[3]});
  if(sel.selectedCount!==22)throw Error('Outliers');
  const fields=['p_PJOB20','ppov_20','p_PJOB00'];
  await call('geoda_view_open',{epoch,kind:'box',fields,hinge:3});
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));

  const fresh=(await state()).epoch;
  const restored=await wait(async()=>(await state()).windows.find(w=>w.kind==='box'&&w.ready&&w.fields.length===3));
  if(restored.fields.join()!==fields.join()||restored.options.hinge!==3||restored.summary.variables[2].upperCount!==1)
    throw Error('Comparison restore '+JSON.stringify(restored));
  await call('geoda_view_close',{epoch:fresh,id:restored.id});
  const v=await wait(current);
  if(v.summary.period!==2||v.summary.periods.length!==3||(await state()).selectedCount!==22)throw Error('Restore '+JSON.stringify(v));
  // Compare two specific periods with an unrelated variable, in selection order.
  await drive('study',async()=>{
    const q=s=>document.querySelector('.d19 '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+document.querySelector('.d19')?.innerText.slice(-400));
    };
    q('canvas').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,button:2,cancelable:true}));
    await wait(()=>q('.lisa-actions:not([hidden])'));
    q('[data-variable-settings]').click();
    await wait(()=>q('[data-compare-variables]'));
    q('[data-compare-variables]').click();
    await wait(()=>q('#box-variables'));
    q('[data-clear-variables]').click();
    await wait(()=>!q('[data-candidate]:checked'));
    const click=async name=>{
      const input=q('[data-candidate][value="'+name+'"]');
      input.click();
      await wait(()=>input.hasAttribute('data-variable'));
    };
    await click('p_PJOB20');
    if(!q('.d19-modal button[type=submit]').disabled)throw Error('Comparison needs two fields');
    await click('ppov_20');await click('p_PJOB00');
    q('.d19-modal button[type=submit]').click();
    await wait(()=>q('.box-scroll canvas')&&q('[data-field-name="p_PJOB00"]'));
    const medians=[...q('[data-time-stat=median]').querySelectorAll('td')].map(el=>+el.textContent);
    if(medians.join()!=='46.8921,82.2,43.1461')throw Error('Comparison medians '+medians);
    q('[data-field-name="p_PJOB00"][data-outliers=upper]').click();
  },'timeBoxes240');
  const comparison=await wait(async()=>{
    const view=await current();
    return view?.summary?.variables?.length===3&&(await state()).selectedCount===14&&view;
  });
  if(comparison.fields.join()!==fields.join()||comparison.summary.variables.map(b=>b.lowerCount).join()!=='2,17,11'||
     comparison.summary.periods||comparison.options.sync)throw Error(JSON.stringify(comparison));
  if(capture)await capture('comparison','.d19 .box-scroll');
  await call('geoda_time_seek',{epoch:fresh,index:1});
  const {view:wide}=await call('geoda_view_update',{epoch:fresh,id:v.id,hinge:3});
  if(wide.fields.join()!==fields.join()||wide.summary.variables[2].upperCount!==1)throw Error('Pinned box fields or hinge');
  const png=await call('geoda_plot_image',{epoch:fresh,id:v.id,width:960});
  if(png.width!==960||png.base64.length<4000)throw Error('Comparison image');
  return {table,periods:w.summary.periods.map(p=>p.label),outliers:sel.selectedCount,fields};
}
module.exports={timeBoxes};
