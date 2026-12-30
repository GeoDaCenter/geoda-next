async function matrixColors({call,toolbar,drive,menu,save,reopen}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>{localStorage.setItem('geoda-next.language','zh');localStorage.setItem('geoda-next.appearance.v1','dark')});
  else await toolbar(()=>{
    const key='geoda-next.appearance.v1';
    localStorage.setItem(key,'light');
    window.dispatchEvent(new StorageEvent('storage',{key}));
  });
  const wait=async f=>{
    for(let i=0;i<360;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  const current=async()=> (await call('geoda_workspace_state',{})).windows.find(w=>w.kind==='matrix'&&w.ready);
  const fields=['ppov_20','pfood_20','c_ptot12','ALTID'];
  const {view}=await call('geoda_view_open',{epoch,kind:'matrix',fields});
  const initial=await drive('study',async()=>{
    const root=document.querySelector('.mx19'),q=s=>root.querySelector(s);
    const wait=async f=>{for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
    await wait(()=>q('canvas'));
    const start=[root.dataset.point,root.dataset.line];
    q('canvas').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,button:2,cancelable:true}));
    await wait(()=>q('[data-submenu=Color]'));
    q('[data-submenu=Color]').click();
    await wait(()=>q('[data-back]'));
    const edit=async(key,value)=>{
      const input=q('[data-matrix-color='+key+']');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,value);
      input.dispatchEvent(new Event('input',{bubbles:true}));
      await wait(()=>root.dataset[key]===value);
    };
    await edit('line','#ff4567');await edit('point','#12bbaf');
    q('[data-reset-colors]').click();
    await wait(()=>root.dataset.line===start[1]&&root.dataset.point===start[0]);
    return start;
  },'matrixColors248');
  if(initial.join()!==(menu?'#81baff,#dca1ed':'#004ff1,#64006e'))throw Error('Default colors '+initial);
  const edit=args=>call('geoda_view_update',{epoch,id:view.id,...args});
  await edit({point:'#4578ac',line:'#ec4596'});
  let bad=false;
  try{await edit({resetColors:true,line:'#123456'})}catch{bad=true}
  if(!bad)throw Error('Ambiguous colors');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));

  const next=await wait(current);
  if(next.options.line!=='#ec4596'||next.options.point!=='#4578ac'||next.summary.fitted!==12)throw Error(JSON.stringify(next).slice(0,300));
  const restored=await call('geoda_view_update',{epoch:(await call('geoda_workspace_state',{})).epoch,id:next.id,resetColors:true});
  if(restored.view.options.line||restored.view.options.point)throw Error('Persisted automatic colors');
  return {initial,point:next.options.point,line:next.options.line,fits:next.summary.fitted};
}
module.exports={matrixColors};
