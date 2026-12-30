async function sparseAxes({menu,call,toolbar,drive,capture,save,reopen}){
  const wait=async f=>{
    for(let i=0;i<400;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const current=async()=> (await state()).windows.find(w=>w.kind==='SCATTER'&&w.ready);
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  const labels=['A','B','C','D'];
  for(const [name,fields] of [['Jobs',['','p_PJOB00','p_PJOB10','p_PJOB20']],['Housing',['p_PHA00','','p_PHA10','p_PHA20']]])
    await call('geoda_time_group',{epoch,name,fields,labels});
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  await toolbar(()=>document.querySelector('[data-tool=SCATTER]').click());
  const label=await drive('study',async()=>{
    const q=s=>document.querySelector('.s19 '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+document.querySelector('.s19')?.innerText.slice(-180));
    };
    await wait(()=>q('[data-variable="0"]'));
    const set=(el,v)=>{el.value=v;el.dispatchEvent(new Event('change',{bubbles:true}))};
    for(const i of [0,1]){
      const field=q('[data-variable="'+i+'"]'),period=q('[data-picker-period="'+i+'"]');
      set(field,i?'p_PHA00':'p_PJOB00');
      await wait(()=>period.options[i].disabled&&period.value===String(1-i));
      set(period,String(3-i));
      await wait(()=>field.value===(i?'p_PHA10':'p_PJOB20'));
    }
    const label=q('[data-picker-period="1"]').options[1].textContent;
    q('[data-variable-ok]').click();
    await wait(()=>q('[data-regime=All]'));
    return label;
  },'sparseAxes406');
  if(!label.includes(menu?'占位符':'placeholder'))throw Error(label);
  const initial=await wait(current);
  const seek=async(index,expected)=>{
    await call('geoda_time_seek',{epoch,index});
    return wait(async()=>{const v=await current();return v?.fields.join()===expected&&v});
  };
  if(initial.fields.join()!=='p_PJOB20,p_PHA10'||initial.summary.n!==570)throw Error('Initial axes');
  const first=await seek(1,'p_PJOB00,p_PHA00');
  const held=await seek(2,first.fields.join());
  if(JSON.stringify(held.summary.missingPeriods)!=='[{"axis":"Y","period":1}]'||
    held.summary.full.slope.value!==first.summary.full.slope.value||JSON.stringify(held.summary.timeLimits)!==JSON.stringify(first.summary.timeLimits))throw Error('Moved through a missing period');
  if(capture)await capture('gap','[data-axis-gap]');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  const restored=await wait(current);
  epoch=(await state()).epoch;
  if(restored.summary.missingPeriods[0]?.axis!=='Y'||restored.fields.join()!==first.fields.join())throw Error('Restore');
  const last=await seek(3,initial.fields.join());
  if(last.summary.full.slope.value!==initial.summary.full.slope.value||last.summary.missingPeriods.length)throw Error('Resume');
  return {label,held:held.summary.axisLabels,resumed:last.summary.axisLabels,n:last.summary.n};
}
module.exports={sparseAxes};
