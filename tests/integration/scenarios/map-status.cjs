async function mapStatus({call,toolbar,menu,drive,capture,save,reopen}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<400;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  const name='Rook502';
  await call('geoda_weights',{epoch,action:'create',name,kind:'rook'});
  const {rows}=await call('geoda_weights',{epoch,action:'inspect',name,includeNeighbors:true,limit:2});
  const {view}=await call('geoda_view_open',{epoch,kind:'mapView',fields:['TOT_POP'],style:'geoquantile',k:4});
  const act=step=>drive('study',async step=>{
    const root=document.querySelector('[data-study=mapView]'),q=s=>root?.querySelector(s);
    const wait=async f=>{for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,25))}throw Error(step+' '+String(f)+' '+root.innerText.slice(-150))};
    const svg=()=>q('svg[data-panel]'),bar=()=>q('[data-map-status]'),detail=()=>q('[data-map-hover]');
    await wait(svg);
    if(step.endsWith(':off')){
      await wait(bar);
      const h=svg().getBoundingClientRect().height;
      svg().dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:228,clientY:170}));
      await wait(()=>q('[data-map-status-toggle][aria-pressed=true]'));
      q('[data-map-status-toggle]').click();
      await wait(()=>!bar()&&svg().getBoundingClientRect().height>h);
      return;
    }
    if(step.endsWith(':hidden')){
      if(bar())throw Error('Status was not hidden');
      return;
    }
    await wait(()=>bar()&&bar().innerText.includes('77'));
    if(step.endsWith(':graph')){
      await wait(()=>detail()?.innerText.includes('·'));
      const current=detail().innerText;
      q('[data-slot="1"]').dispatchEvent(new PointerEvent('pointerover',{bubbles:true}));
      await wait(()=>detail()?.innerText!==current);
      const hovered=detail().innerText;
      q('[data-slot="1"]').dispatchEvent(new PointerEvent('pointerout',{bubbles:true}));
      await wait(()=>detail()?.innerText===current);
      return [current,hovered];
    }
    q('[data-slot="0"]').dispatchEvent(new PointerEvent('pointerover',{bubbles:true}));
    await wait(()=>detail()?.innerText.includes('#1'));
    return bar().innerText;
  },'mapStatus502:'+step);
  const text=await act('initial');
  if(!text.includes(menu?'观测数':'Observations')||!text.includes(menu?'悬停':'Hover'))throw Error(text);
  await call('geoda_selection',{epoch,revision:(await state()).revision,mode:'replace',keys:[rows[0].key]});
  const {id}=view;
  const res=await call('geoda_view_update',{epoch,id,mapGraph:{matrix:name,showGraph:true}});
  if(!res.view.options.status)throw Error('Lost status');
  const details=await act('graph');
  for(const [i,row] of rows.entries()){
    const lines=details[i].split(' · ');
    if(lines[2]?.split(', ').sort().join()!==row.ids.map(String).sort().join()||!lines[1]?.endsWith(' '+row.ids.length))throw Error(JSON.stringify({details,rows}));
  }
  if(capture)await capture('neighbors','[data-map-hover]');
  await act('off');
  await wait(async()=> (await state()).windows.find(w=>w.id===id)?.options.status===false);
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  const s=await wait(async()=>{const s=await state();return !s.empty&&s.epoch!==epoch&&s.windows.some(w=>w.ready&&w.kind==='mapView')&&s});
  const map=s.windows.find(w=>w.kind==='mapView');
  if(map.options.status!==false||s.selectedCount!==1)throw Error('Restore');
  await act('hidden');
  const restored=await call('geoda_view_update',{epoch:s.epoch,id:map.id,status:true});
  if(!restored.view.options.status)throw Error('Restore status');
  return {text,details};
}
module.exports={mapStatus};
