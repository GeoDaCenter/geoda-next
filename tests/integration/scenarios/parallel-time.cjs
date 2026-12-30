async function parallelTime({menu,call,toolbar,drive,capture,save,reopen}){
  const wait=async f=>{
    for(let i=0;i<400;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const current=async()=> (await state()).windows.find(w=>w.kind==='pcp'&&w.ready);
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  const labels=['2000','2010','2020'];
  await call('geoda_time_group',{epoch,name:'p_PJOB',fields:['p_PJOB00','p_PJOB10','p_PJOB20'],labels});
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  await toolbar(()=>document.querySelector('[data-tool=pcp]').click());
  await drive('study',async()=>{
    const q=s=>document.querySelector('.m20 '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+document.querySelector('.m20')?.innerText.slice(-230));
    };
    await wait(()=>q('[data-pcp-list="0"]'));
    const list=q('[data-pcp-list="0"]'),chosen=q('[data-pcp-list="1"]');
    const years=[...list.options].filter(o=>o.value.startsWith('p_PJOB'));
    if(years.map(o=>o.text).join()!=='p_PJOB (2000),p_PJOB (2010),p_PJOB (2020)')throw Error('Period order');
    for(const o of years){
      list.value=o.value;
      list.dispatchEvent(new Event('change',{bubbles:true}));
      o.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));
      await wait(()=>[...chosen.options].at(-1)?.value===o.value);
    }
    q('[data-variable-ok]').click();
    await wait(()=>q('[data-handle="2"]')&&q('canvas')?.dataset.visible==='570');
    q('canvas').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,button:2,cancelable:true}));
    await wait(()=>q('[data-follow="2"]'));
    for(const i of [1,2]){
      const option=q('[data-follow="'+i+'"]');
      if(!option.checked||!option.parentElement.textContent.includes(i===1?'2010':'2020'))throw Error('Ambiguous time option');
      option.click();
      await wait(()=>!option.checked);
    }
    q('[data-pcp-standard]').click();
    await wait(()=>q('[data-pcp-outliers]')?.textContent.includes('p_PJOB (2000)'));
    q('[data-handle="1"]').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowUp',bubbles:true}));
    await wait(()=>q('[data-handle="0"]')?.previousElementSibling?.dataset.axis68==='p_PJOB10');
  },'parallelTime410');
  const first=await wait(async()=>{const v=await current();return v?.fields[0]==='p_PJOB10'&&v});
  if(first.options.syncFields.join()!=='false,true,false')throw Error('Detached link after reorder');
  const seek=async index=>(await call('geoda_time_seek',{epoch,index})).windows.find(w=>w.kind==='pcp');
  const held=await seek(1);
  if(held.summary.conflicts.join()!=='p_PJOB10'||held.fields.join()!==first.fields.join())throw Error('Duplicate field');
  await call('geoda_view_update',{epoch,id:first.id,fields:['p_PJOB00','p_PJOB10'],theme:'stddev',colorField:'p_PJOB00'});
  const reduced=await wait(current);
  if(reduced.options.syncFields.join()!=='true,false')throw Error('Flag resize');
  const moved=await seek(2);
  if(moved.fields.join()!=='p_PJOB20,p_PJOB10'||moved.options.colorField!=='p_PJOB20'||moved.summary.conflicts.length||moved.summary.axes.length!==2)throw Error('Axes or classification');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  epoch=(await state()).epoch;
  const restored=await wait(current);
  if(restored.summary.axisLabels.join()!=='p_PJOB (2020),p_PJOB (2010)'||restored.options.syncFields.join()!=='true,false')throw Error('Restore');
  if(capture)await capture('periods','[data-axis68=p_PJOB20]');
  return {held:held.summary.conflicts,labels:restored.summary.axisLabels,n:restored.summary.n};
}
module.exports={parallelTime};
