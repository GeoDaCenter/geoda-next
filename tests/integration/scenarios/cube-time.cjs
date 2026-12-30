async function cubeTime({menu,call,toolbar,drive,capture,save,reopen}){
  const wait=async f=>{
    for(let i=0;i<400;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const current=async()=> (await state()).windows.find(w=>w.kind==='3d'&&w.ready);
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  const labels=['A','B','C','2010','2020'];
  for(const name of ['p_PJOB','p_PHA','p_CAR']){
    const fields=[...(name==='p_PJOB'?['',name+'00']:[name+'00','']),'',name+'10',name+'20'];
    await call('geoda_time_group',{epoch,name,fields,labels});
  }
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const fields=['p_PJOB20','p_PHA10','p_CAR10'];
  const {view}=await call('geoda_view_open',{epoch,kind:'bubble',fields});
  await toolbar(()=>document.querySelector('[data-tool="3d"]').click());
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-explore="3d"] '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('.cube165')?.innerText);
    };
    await wait(()=>q('[data-variable-ok]'));
    const fields=[0,1,2].map(i=>q('[data-variable="'+i+'"]').value);
    const periods=[0,1,2].map(i=>q('[data-picker-period="'+i+'"]').value);
    if(fields.join()!=='p_PJOB20,p_PHA10,p_CAR10'||periods.join()!=='4,3,3')throw Error('Draft '+fields+' '+periods);
    q('[data-variable-ok]').click();
    await wait(()=>q('.cube165')?.textContent.includes('p_PJOB (2020)')&&q('canvas'));
    q('[data-project="2"]').click();
    q('canvas').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,button:2,cancelable:true,clientX:340,clientY:200}));
    await wait(()=>q('[data-follow="2"]'));
    if(q('[data-follow="3"]')||q('[data-scale-axis=x]'))throw Error('Unexpected menu');
    q('[data-follow="2"]').click();
    await wait(()=>!q('[data-follow="2"]').checked);
  },'cubeTime409');
  await wait(async()=> (await current())?.options.syncFields?.[2]===false);
  await call('geoda_view_close',{epoch,id:view.id});
  const seek=async index=>{
    const answer=await call('geoda_time_seek',{epoch,index});
    return answer.windows.find(w=>w.kind==='3d');
  };
  const gap=await seek(3);
  if(gap.fields.join()!==fields.join()||gap.summary.missingPeriods[0]?.slot!==1||gap.summary.missingPeriods[0].period!==2)throw Error('Gap '+JSON.stringify(gap).slice(0,420));
  if(capture)await capture('held','[data-axis-gap]');
  const moved=await seek(1);
  if(moved.fields.join()!=='p_PJOB00,p_PHA00,p_CAR10'||moved.summary.missingPeriods.length||!moved.options.projectTo.length)throw Error('Lag or Z changed');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  epoch=(await state()).epoch;
  const restored=await wait(current);
  if(restored.options.syncFields.join()!=='true,true,false'||restored.summary.axisLabels.join()!=='p_PJOB (B),p_PHA (A),p_CAR (2010)')throw Error('Restore');
  await call('geoda_view_update',{epoch,id:restored.id,syncFields:[true,true,true],fields});
  const linked=await seek(0);
  if(linked.fields.join()!=='p_PJOB00,p_PHA00,p_CAR00'||linked.summary.n!==570)throw Error('Re-link or edge');
  return {held:gap.summary.missingPeriods,moved:moved.summary.axisLabels,linked:linked.summary.axisLabels};
}
module.exports={cubeTime};
