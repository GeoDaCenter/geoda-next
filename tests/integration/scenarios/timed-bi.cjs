async function timedBi({call,toolbar,menu,drive,capture,save,reopen}){
  const start=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>{localStorage.setItem('geoda-next.language','zh');window.dispatchEvent(new Event('geoda-next.language'))});
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<400;i++){
      const r=await f();if(r)return r;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error(String(f));
  };
  const epoch=start;
  const labels=['2000','2010','2020'];
  for(const name of ['p_P614NS','p_PJOB','p_PHA','p_CAR'])
    await call('geoda_time_group',{epoch,name,labels,fields:labels.map(v=>name+v.slice(-2))});
  await call('geoda_time_seek',{epoch,index:1});
  const {view}=await call('geoda_view_open',{epoch,kind:'localBi',fields:['p_PHA10','p_CAR00'],weights:'',
    sync:true,syncSecond:true,cluster:true,significance:true,scatter:false,permutations:99});
  const check=(pair,x=true,y=true)=>wait(async()=>{
    const ws=(await state()).windows;
    const a=ws.find(w=>w.kind==='localBi'),b=ws.find(w=>w.sourceId===a?.id&&w.role==='significance');
    if(!a?.ready||!b?.ready||a.fields.join()!==pair||b.fields.join()!==pair)return;
    if(a.options.sync!==x||a.options.syncSecond!==y||b.summary.sync!==x||b.summary.syncSecond!==y)return;
    if(!b.title.includes('p_PHA (20'+pair.slice(5,7)+') w/ p_CAR (20'+pair.slice(-2)+')'))throw Error(b.title);
    return {id:b.id,title:b.title,counts:a.summary.counts};
  });
  const seek=index=>call('geoda_time_seek',{epoch,index});
  const first=await check('p_PHA10,p_CAR00');
  await seek(2);const later=await check('p_PHA20,p_CAR10');
  await seek(0);const early=await check('p_PHA10,p_CAR00');
  if(first.counts.join()!==early.counts.join()||first.counts.join()===later.counts.join())throw Error('Lagged analysis');
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-linked-lisa] '+s);
    const wait=async f=>{for(let i=0;i<150;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
    q('.lm-canvas svg').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await wait(()=>q('[data-submenu=time]'));q('[data-submenu=time]').click();
    await wait(()=>q('[data-lisa-sync]')?.checked&&q('[data-lisa-sync-second]')?.checked);
    if(!q('[data-lisa-sync]').parentElement.textContent.includes('p_PHA')||!q('[data-lisa-sync-second]').parentElement.textContent.includes('p_CAR'))throw Error('Labels');
  },'timedBi314');
  if(capture)await capture('time','[data-linked-lisa]');
  await drive('study',()=>document.querySelector('[data-linked-lisa] [data-lisa-sync-second]').click(),'timedBi314');
  await check('p_PHA10,p_CAR00',true,false);
  await seek(2);const pinned=await check('p_PHA20,p_CAR00',true,false);
  if(pinned.id!==first.id)throw Error('Replaced window');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  const restored=await check('p_PHA20,p_CAR00',true,false);
  if(restored.counts.join()!==pinned.counts.join())throw Error('Restored different analysis');
  const reopened=(await state()).epoch;
  const update=patch=>call('geoda_view_update',{epoch:reopened,id:restored.id,...patch});
  await update({sync:false});
  const resumed=await update({syncSecond:true});
  if(resumed.view.fields.join()!=='p_PHA20,p_CAR20')throw Error(JSON.stringify(resumed));
  await call('geoda_time_seek',{epoch:reopened,index:1});
  const second=await check('p_PHA20,p_CAR10',false,true);
  if(second.counts.join()!==later.counts.join())throw Error('Lag mismatch');
  return {first,later,pinned,restored,second};
}
module.exports={timedBi};
