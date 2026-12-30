async function bubbleTime({menu,call,toolbar,drive,capture,save,reopen}){
  const wait=async f=>{
    for(let i=0;i<400;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const current=async()=> (await state()).windows.find(w=>w.kind==='bubble'&&w.ready);
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  const labels=['2000','2010','2020'];
  for(const name of ['p_PJOB','p_PHA','p_CAR'])
    await call('geoda_time_group',{epoch,name,fields:labels.map(y=>name+y.slice(-2)),labels});
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  await toolbar(()=>document.querySelector('[data-tool=bubble]').click());
  const act=step=>drive('study',async step=>{
    const q=s=>document.querySelector('.m20 '+s);
    const wait=async f=>{
      for(let i=0;i<320;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+document.querySelector('.m20')?.innerText.slice(-250));
    };
    if(step.endsWith(':pick')){
      await wait(()=>q('[data-variable-ok]'));
      const set=(el,v)=>{el.value=v;el.dispatchEvent(new Event('change',{bubbles:true}))};
      for(const [i,name] of ['p_PJOB','p_PHA','p_CAR'].entries()){
        const field=q('[data-variable="'+i+'"]'),period=q('[data-picker-period="'+i+'"]');
        set(field,name+'00');
        await wait(()=>field.value===name+'00');
        set(period,i?'1':'2');
        await wait(()=>field.value===name+(i?'10':'20'));
      }
      await wait(()=>q('[data-variable="3"]').value==='p_CAR10'&&q('[data-picker-period="3"]').value==='1');
      q('[data-variable-ok]').click();
      await wait(()=>q('aside strong')?.textContent.includes('p_CAR (2010)')&&q('canvas'));
    }
    await wait(()=>q('canvas'));
    q('canvas').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,button:2,clientX:224,clientY:140}));
    await wait(()=>q('[data-follow="3"]')&&q('[data-scale-axis=y]'));
    if(step.endsWith(':pick')){
      if(![0,1,2,3].every(i=>q('[data-follow="'+i+'"]').checked))throw Error('Default links');
      q('[data-follow="3"]').click();
      await wait(()=>!q('[data-follow="3"]').checked);
      q('[data-scale-axis=y]').click();
      await wait(()=>!q('[data-scale-axis=y]').checked);
    }else{
      q('[data-plot-selection]').click();
      await wait(()=>q('[data-study-selection][open]'));
      if(q('#weights22-count-field').value!=='SELECTED')throw Error('Selection field');
      q('[data-study-selection] button[type=button]').click();
      await wait(()=>!q('[data-study-selection]'));
    }
  },'bubbleTime408:'+step);
  await act('pick');
  const start=await wait(async()=>{const v=await current();return v?.options.timeScaleY===false&&v.options.syncFields?.[3]===false&&v});
  if(start.summary.axisLabels.join()!=='p_PJOB (2020),p_PHA (2010),p_CAR (2010),p_CAR (2010)'||
    !start.summary.timeLimits[0]||start.summary.timeLimits[1]||start.summary.n!==570)throw Error(JSON.stringify(start.summary).slice(0,540));
  await call('geoda_time_seek',{epoch,index:1});
  const moved=await wait(current);
  if(moved.fields.join()!=='p_PJOB10,p_PHA00,p_CAR00'||moved.options.colorField!=='p_CAR10'||
    moved.summary.counts.join()!==start.summary.counts.join()||moved.summary.axes.x.labels.join()!==start.summary.axes.x.labels.join())
    throw Error(JSON.stringify(moved).slice(0,660));
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  epoch=(await state()).epoch;
  const restored=await wait(current);
  if(restored.options.syncFields.join()!=='true,true,true,false'||restored.summary.axisLabels.join()!==moved.summary.axisLabels.join())throw Error('Restore');
  if(capture)await capture('lag','.m20 aside strong');
  await act('save');
  await call('geoda_view_update',{epoch,id:restored.id,syncFields:[true,true,true,true],timeScaleY:true,colorField:'p_CAR00'});
  await call('geoda_time_seek',{epoch,index:2});
  const linked=await wait(current);
  if(linked.options.colorField!=='p_CAR10'||!linked.summary.timeLimits[1]||linked.fields.join()!==start.fields.join())throw Error('Re-link');
  return {labels:moved.summary.axisLabels,linked:linked.summary.axisLabels,n:linked.summary.n};
}
module.exports={bubbleTime};
