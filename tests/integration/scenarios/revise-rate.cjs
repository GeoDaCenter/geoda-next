async function reviseRate({toolbar,call,drive,menu,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const {view}=await call('geoda_view_open',{epoch,kind:'rate',fields:['UND5','TOT_POP'],classification:'geojenks'});
  const current=async()=>{
    const maps=(await call('geoda_workspace_state',{})).windows.filter(w=>w.kind==='rate');
    if(maps.length!==1||maps[0].id!==view.id||!maps[0].ready)throw Error('Original map lost');
    return maps[0].summary.legend.map(v=>v.count).join();
  };
  const act=step=>drive('study',async step=>{
    const root=document.querySelector('[data-study=rate]');
    const q=s=>root.querySelector(s),d=s=>q('[data-rate-revise] '+s);
    async function wait(f){
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,24))}
      throw Error(String(f)+' '+root.innerText.slice(-250));
    }
    if(step.endsWith(':cancel'))return d('[data-rate-cancel]').click();
    if(step.endsWith(':ok')){
      d('[type=submit]').click();
      await wait(()=>!q('[data-rate-revise]')&&q('[data-rate-map]'));
      return;
    }
    q('[data-rate-map]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await wait(()=>q('[data-rate-method=rate]'));
    q('[data-rate-method=rate]').click();
    await wait(()=>q('[data-rate-revise][open]'));
    if(d('[data-variable="0"]').value!=='UND5'||d('[data-variable="1"]').value!=='TOT_POP'||
      d('[data-rate-theme]').value!=='geoquantile'||d('[data-setting=classes]').value!=='4')throw Error('Revision defaults');
    if(step.endsWith(':invalid')){
      const el=d('[data-variable="1"]');
      el.value='UND5';el.dispatchEvent(new Event('change',{bubbles:true}));
      await wait(()=>d('[type=submit]').disabled&&d('[role=alert]'));
    }
    return d('h2').textContent;
  },'reviseRate353:'+step);
  await act('invalid');
  const draft=await current();
  await act('cancel');
  if(await current()!==draft||draft!=='8,28,40,1')throw Error('Cancelled map changed');
  const title=await act('valid');
  if(capture)await capture('revision','[data-rate-revise]');
  await act('ok');
  let quantile;
  for(let i=0;i<100&&(!quantile||quantile===draft);i++){
    await new Promise(r=>setTimeout(r,30));quantile=await current();
  }
  if(quantile!=='19,19,20,19')throw Error(quantile);
  const revised=await call('geoda_view_update',{epoch,id:view.id,classification:'box15'});
  const box=revised.view.summary.legend.map(v=>v.count);
  if(box.length!==6||revised.view.id!==view.id||revised.view.fields.join()!=='UND5,TOT_POP')throw Error('Update lost window');
  return {title,draft,quantile,box};
}
module.exports={reviseRate};
