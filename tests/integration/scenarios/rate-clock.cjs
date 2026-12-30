async function rateClock({call,toolbar,drive,menu,capture,save,reopen},menuOnly=false){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  for(const name of ['p_PHA','p_PJOB']){
    await call('geoda_time_group',{epoch,name,fields:[name+'00','',name+'10',name+'20'],labels:['2000','gap','2010','2020']});
  }
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const wait=async f=>{
    for(let i=0;i<480;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,24))}
    throw Error(String(f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const open=async(kind,fields,settings={})=>(await call('geoda_view_open',{epoch,kind,fields,...settings})).view;
  const first=['p_PHA10','p_PJOB20'];
  const {id}=await open('rate',first);
  const pin=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=rate] '+s);
    const wait=async f=>{
      for(let i=0;i<260;i++){if(f())return;await new Promise(r=>setTimeout(r,25))}
      throw Error(String(f));
    };
    await wait(()=>q('[data-rate-map]'));
    q('[data-rate-map]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await wait(()=>q('[data-rate-time] summary'));
    q('[data-rate-time] summary').click();
    const x=q('[data-rate-follow="0"]'),y=q('[data-rate-follow="1"]');
    if([x,y].some(el=>el.offsetWidth<12||el.offsetWidth>20||el.offsetHeight>20||el.parentElement.scrollWidth>el.parentElement.clientWidth+1))throw Error('Time menu size');
    if(!x.checked||!y.checked)throw Error('Sync defaults');
    x.click();
    await wait(()=>!x.checked&&y.checked);
    return q('[data-rate-time]').innerText;
  },'rateClock441');
  if(capture)await capture('sync','[data-rate-time]');
  await wait(async()=> (await state()).windows.find(w=>w.id===id&&w.options.syncFields?.[0]===false));
  if(menuOnly===true)return {pin};
  const seek=async index=>(await call('geoda_time_seek',{epoch,index})).windows.find(w=>w.id===id);
  const held=await seek(1);
  if(held.fields.join()!==first.join()||held.summary.missingPeriods[0]?.slot!==1)throw Error('Gap');
  const stepped=await call('geoda_time_step',{epoch,frames:1});
  const same=stepped.windows.find(w=>w.id===id);
  if(same.fields.join()!=='p_PHA10,p_PJOB10'||same.summary.missingPeriods.length)throw Error('Step '+same.fields);
  const rows=async id=>(await call('geoda_analysis_rows',{epoch,id,limit:100})).rows;
  const ref=await open('rate',same.fields,{syncFields:[false,false]});
  if(JSON.stringify(await rows(ref.id))!==JSON.stringify(await rows(id)))throw Error('Stale rates');
  await call('geoda_view_close',{epoch,id:ref.id});
  const end=await seek(3);
  if(end.fields.join()!==first.join())throw Error('Event not pinned');
  const update=syncFields=>call('geoda_view_update',{epoch,id,syncFields});
  let rejected=false;
  try{await update([true,true,false])}catch{rejected=true}
  if(!rejected)throw Error('Too many flags');
  await update([true,true]);
  const gap=await seek(0);
  if(gap.fields.join()!==first.join()||gap.summary.missingPeriods[0]?.period!==1)throw Error('Lag not preserved');
  await update([true,false]);
  const current=await seek(2);
  if(current.fields.join()!==first.join()||current.summary.missingPeriods.length)throw Error('Release');
  const collision=await open('eb',['p_PHA10','p_PHA20'],{syncFields:[true,false]});
  const moved=await call('geoda_time_seek',{epoch,index:3});
  const blocked=moved.windows.find(w=>w.id===collision.id);
  if(blocked.fields.join()!==collision.fields.join()||blocked.summary.conflicts?.[0]!=='p_PHA20')throw Error('Collision');
  await call('geoda_view_close',{epoch,id:collision.id});
  const last=moved.windows.find(w=>w.id===id);
  if(last.fields.join()!=='p_PHA20,p_PJOB20')throw Error('Base not pinned');
  await save(wait);
  await toolbar(()=>{
    document.querySelector('[data-tool=CLOSE]').click();
    document.querySelector('.close-workspace [value=close]').click();
  });
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  const maps=await wait(async()=>{
    const s=await state(),list=s.windows.filter(w=>w.kind==='rate'&&w.ready);
    return s.epoch!==epoch&&list.length===1&&list;
  });
  const [map]=maps;
  if(map.fields.join()!==last.fields.join()||map.options.syncFields.join()!=='true,false')throw Error('Lost time options');
  return {pin,held:held.summary.missingPeriods,step:same.fields,restored:map.fields,conflicts:blocked.summary.conflicts};
}
module.exports={rateClock};
