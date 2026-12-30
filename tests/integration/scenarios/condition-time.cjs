async function conditionTime({menu,call,toolbar,drive,capture,save,reopen}){
  const wait=async f=>{
    for(let i=0;i<400;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const current=async()=> (await state()).windows.find(w=>w.kind==='conditional'&&w.ready);
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  const labels=['2000','2010','2020'];
  for(const name of ['p_PJOB','p_PHA','p_CAR','p_P614NS'])
    await call('geoda_time_group',{epoch,name,fields:labels.map(y=>name+y.slice(-2)),labels});
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Explore','conditional-scatter');
  }else{
    await toolbar(()=>document.querySelector('[data-tool=conditional]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=conditional-scatter]')));
    await toolbar(()=>document.querySelector('[data-command=conditional-scatter]').click());
  }
  const act=step=>drive('study',async step=>{
    const q=s=>document.querySelector('.m20 '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+document.querySelector('.m20')?.innerText.slice(-320));
    };
    if(step.endsWith(':map')){
      await wait(()=>q('svg[data-micromap]')?.textContent.includes('p_PHA (2000)')&&q('svg[data-micromap]').textContent.includes('p_PJOB (2010)'));
      q('svg[data-micromap]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,button:2}));
      await wait(()=>q('[data-follow="2"]')&&q('[data-plot-selection]'));
      if(q('[data-follow="3"]'))throw Error('Extra map role');
      q('[data-plot-selection]').click();
      await wait(()=>q('[data-study-selection][open]'));
      if(q('#weights22-count-field').value!=='SELECTED')throw Error('Defaults');
      q('[data-study-selection] button[type=button]').click();
      return;
    }
    await wait(()=>q('[data-variable-ok]'));
    const set=(el,v)=>{el.value=v;el.dispatchEvent(new Event('change',{bubbles:true}))};
    for(const [i,name] of ['p_PJOB','p_PHA','p_CAR','p_P614NS'].entries()){
      const field=q('[data-variable="'+i+'"]'),period=q('[data-picker-period="'+i+'"]');
      set(field,name+'00');
      await wait(()=>field.value===name+'00');
      set(period,i?'1':'2');
      await wait(()=>field.value===name+(i?'10':'20'));
    }
    q('[data-variable-ok]').click();
    await wait(()=>q('[data-panel="8"]')&&q('canvas'));
    q('canvas').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,button:2,cancelable:true}));
    await wait(()=>q('[data-follow="3"]'));
    const role=q('[data-follow="2"]');
    if(!role.parentElement.textContent.includes('p_CAR (2010)'))throw Error('Role order');
    role.click();
    await wait(()=>!q('[data-follow="2"]').checked);
  },'conditionTime411:'+step);
  await act('pick');
  const first=await wait(async()=>{const v=await current();return v?.options.syncFields?.[2]===false&&v});
  const seek=async index=>(await call('geoda_time_seek',{epoch,index})).windows.find(w=>w.kind==='conditional');
  const moved=await seek(1);
  if(moved.fields.join()!=='p_PJOB10,p_PHA00,p_CAR10,p_P614NS00'||moved.summary.counts.reduce((a,b)=>a+b)!==570)throw Error('Scatter shift');
  const update=async args=>(await call('geoda_view_update',{epoch,id:first.id,...args})).view;
  const box=await update({facet:'box',hm:'none',fields:moved.fields.slice(1,3)});
  if(box.options.syncFields.join()!=='true,false'||box.summary.cols!==1||!box.summary.cells.some(c=>Number.isFinite(c.median)))throw Error('Box flags');
  const histogram=await update({facet:'histogram',intervals:9});
  if(histogram.summary.edges.length!==10||histogram.options.syncFields.join()!=='true,false')throw Error('Histogram flags');
  const map=await update({facet:'map',hm:'geoquantile',fields:moved.fields.slice(0,3)});
  if(map.options.syncFields.join()!=='true,true,false'||map.summary.counts.join()!==moved.summary.counts.join())throw Error('Map flags');
  await act('map');
  if(capture)await capture('map','[data-micromap]');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  epoch=(await state()).epoch;
  const restored=await wait(current);
  if(restored.options.syncFields.join()!=='true,true,false'||restored.summary.axisLabels.join()!==map.summary.axisLabels.join())throw Error('Restore');
  await call('geoda_view_update',{epoch,id:restored.id,syncFields:[true,true,true]});
  const linked=await seek(2);
  if(linked.fields.join()!=='p_PJOB20,p_PHA10,p_CAR20')throw Error('Link');
  return {scatter:moved.summary.axisLabels,box:box.summary.axisLabels,histogram:histogram.summary.edges.length,map:linked.summary.axisLabels};
}
module.exports={conditionTime};
