async function rateVariable({toolbar,call,drive,menu,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const {view}=await call('geoda_view_open',{epoch,kind:'rate',fields:['UND5','TOT_POP']});
  const state=async()=>(await call('geoda_workspace_state',{})).windows;
  const act=step=>drive('study',async step=>{
    const root=document.querySelector('[data-study=rate]'),q=s=>root.querySelector(s);
    const wait=async f=>{
      for(let i=0;i<280;i++){if(f())return;await new Promise(r=>setTimeout(r,24))}
      throw Error(String(f)+' '+root.innerText.slice(-300));
    };
    if(step.endsWith(':open')){
      q('[data-rate-variable-map] [type=submit]').click();
      await wait(()=>!q('[data-rate-variable-map]'));
      return;
    }
    q('[data-rate-map]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await wait(()=>q('[data-rate-types]'));
    q('[data-rate-types] summary').click();
    const box=q('[data-rate-change=map-box15]');
    if(!box.getClientRects().length)throw Error('Missing box map');
    box.click();
    await wait(()=>q('[data-rate-variable-map][open]'));
    const list=q('[data-rate-variable-map] select');
    if(list.value!=='UND5'||!list.size)throw Error('Expected event variable');
    if(step.endsWith(':cancel')){
      q('[data-rate-variable-map] button[type=button]').click();
      await wait(()=>!q('[data-rate-variable-map]'));
      return;
    }
    return q('#rate-variable-title').textContent;
  },'rateVariable354:'+step);
  await act('cancel');
  if((await state()).some(w=>w.kind==='mapView'))throw Error('Cancel opened a window');
  const title=await act('choose');
  if(capture)await capture('single354','[data-rate-variable-map]');
  await act('open');
  let source,rate;
  for(let i=0;i<300&&!source;i++){
    const windows=await state();
    source=windows.find(w=>w.kind==='mapView'&&w.ready);
    rate=windows.find(w=>w.id===view.id&&w.ready);
    if(!source)await new Promise(r=>setTimeout(r,26));
  }
  if(source?.fields.join()!=='UND5'||source.options.style!=='box15'||rate?.fields.join()!=='UND5,TOT_POP'||
    rate.summary.legend.map(v=>v.count).join()!=='19,19,20,19')throw Error('Lost rate or variable');
  const box=source.summary.maps[0];
  const api=await call('geoda_view_open',{epoch,kind:'mapView',fields:['UND5'],style:'box15'});
  if(box.counts.length!==6||box.counts.reduce((a,b)=>a+b)!==77||
    JSON.stringify(box)!==JSON.stringify(api.view.summary.maps[0]))throw Error('Wrong classification');
  return {title,rate:rate.fields,box};
}
module.exports={rateVariable};
