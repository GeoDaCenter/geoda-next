async function independentColors({call,toolbar,menu,drive,capture,save,reopen}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,menu?'Ceara':'Carjackings');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<480;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,22))}
    throw Error(String(f));
  };
  const {view}=await call('geoda_view_open',{epoch,kind:'mapView',fields:[menu?'housing':'Beat'],style:'geoquantile',k:5,
    background:'#ddeeaa',legendBackground:'#deecfc'});
  const apply=patch=>call('geoda_view_update',{epoch,id:view.id,...patch});
  if(await apply(menu?{boundary:true,outlines:true}:{boundary:true}).then(()=>true,()=>false))throw Error('Invalid boundary');
  const label=await drive('study',async()=>{
    const root=document.querySelector('[data-study=mapView]'),q=s=>root.querySelector(s);
    const wait=async f=>{
      for(let i=0;i<380;i++){if(f())return;await new Promise(r=>setTimeout(r,21))}
      throw Error(String(f)+' '+root.innerText.slice(-180));
    };
    const context=el=>el.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:230,clientY:180}));
    await wait(()=>q('svg[data-panel] [data-slot]'));
    const area=!!q('path[data-slot]');
    context(q('svg[data-panel]'));
    await wait(()=>q('[data-submenu=Color]')?.offsetWidth);
    const color=q('[data-submenu=Color]');
    const label=color.innerText;
    color.click();
    await wait(()=>q('[data-lisa-outlines]')?.offsetWidth);
    const toggle=q('[data-lisa-boundary-toggle]'),bg=q('input[data-lisa-background]');
    if(!toggle.disabled||!q('[data-lisa-outlines]').checked||bg.value!=='#ddeeaa')throw Error('Color defaults');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(bg,'#edeafc');
    bg.dispatchEvent(new Event('input',{bubbles:true}));
    q('[data-lisa-outlines]').click();
    await wait(()=>q('[data-slot]').getAttribute('stroke')==='none');
    if(toggle.disabled===area)throw Error('Wrong geometry gate');
    if(area){
      toggle.click();
      await wait(()=>q('[data-lisa-boundary] filter'));
      if(q('[data-lisa-boundary]').querySelectorAll('path').length!==184)throw Error('Missing perimeter');
    }
    context(q('[data-bin="1"]'));
    await wait(()=>q('#map-background'));
    if(q('#map-background').value!=='#edeafc'||q('#legend-bg').value!=='#deecfc'||q('#legend-outlines').checked||
      !!q('#map-boundary')?.checked!==area)throw Error('Legend mismatch');
    q('#legend-apply').click();
    return label;
  },'independentColors506');
  const current=async()=>{const v=(await state()).windows.find(w=>w.kind==='mapView'&&w.ready);
    const a=v?.options.appearance;
    return a?.map_background==='#edeafc'&&a.background==='#deecfc'&&a.outlines===false&&!!a.boundary===!!menu&&v};
  await wait(current);
  if(capture)await capture('perimeter','[data-study=mapView]');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  const restored=await wait(current);
  const next=(await state()).epoch;
  const svg=atob((await call('geoda_plot_image',{epoch:next,id:restored.id,format:'svg'})).base64);
  if(!svg.includes('#edeafc')||svg.includes('data-lisa-boundary')!==!!menu)throw Error('Image after reload');
  await call('geoda_view_update',{epoch:next,id:restored.id,outlines:true});
  await wait(async()=>{const a=(await state()).windows.find(w=>w.ready&&w.id===restored.id)?.options.appearance;return a?.outlines&&!a.boundary});
  return {label,area:!!menu};
}
module.exports={independentColors};
