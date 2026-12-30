async function windowMenu({toolbar,drive,menu,menuItems,call}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  const state=()=>call('geoda_workspace_state',{epoch,layout:true});
  const open=async(field,intervals)=>(await call('geoda_view_open',{epoch,kind:'HISTOGRAM',fields:[field],intervals})).view;
  const a=await open('ppov_20',12),b=await open('pfood_20',7);
  const wait=async f=>{
    for(let i=0;i<300;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f)+' '+JSON.stringify((await state()).windows.map(w=>[w.windowTitle,w.minimized])));
  };
  const find=async id=>(await state()).windows.find(w=>w.id===id);
  const action=(id,windowAction,extra={})=>call('geoda_view_update',{epoch,id,windowAction,...extra});
  const start=await state();
  if(start.windows.find(w=>w.id===a.id)?.minimized!==false)throw Error('Start');
  let rejected=false;
  try{await action(a.id,'minimize',{intervals:5})}catch{rejected=true}
  if(!rejected||(await find(a.id)).minimized)throw Error('Mixed edit');
  const titles=[];
  await menu('File','preferences');
  for(const code of ['zh','en']){
    await drive('study',async step=>{
      const el=document.querySelector('#pref-language');
      el.value=step.split(':')[1];el.dispatchEvent(new Event('change',{bubbles:true}));
      await new Promise(requestAnimationFrame);
      document.querySelector('#pref-apply').click();
    },'windowMenu519:'+code);
    const name=code==='zh'?'直方图':'Histogram';
    const target=await wait(async()=>{const w=await find(a.id);return w?.windowTitle?.startsWith(name+' · ppov_20')&&w});
    titles.push(target.windowTitle);
    const {view}=await action(a.id,'minimize');
    if(!view.minimized||(await find(b.id)).minimized)throw Error('Wrong window');
    if(!menuItems&&code==='zh'){
      const entries=await toolbar(async()=>{
        const toggle=document.querySelector('[data-menu=Window]');
        toggle.click();await new Promise(requestAnimationFrame);
        const buttons=[...document.querySelectorAll('[data-command^="window-"]')];
        const labels=buttons.map(b=>b.textContent);
        const entry=buttons.find(b=>b.textContent.includes('ppov_20'));
        if(!toggle.textContent.includes('窗口')||!entry?.textContent.includes('已最小化'))throw Error(JSON.stringify(labels));
        entry.click();
        return labels;
      });
      if(!entries.some(s=>s.includes('直方图 · pfood_20')))throw Error('Missing second window');
      await wait(async()=>!(await find(a.id)).minimized);
    }else await action(a.id,'restore');
  }
  const end=await state();
  if(start.revision!==end.revision)throw Error('Selection changed');
  for(const v of [a,b]){
    const w=end.windows.find(it=>it.id===v.id);
    if(w.minimized||w.version!==v.version||w.options.intervals!==v.options.intervals||
       JSON.stringify(w.summary)!==JSON.stringify(v.summary))throw Error('Recomputed '+v.id);
  }
  return {titles,intervals:[a.options.intervals,b.options.intervals],rejected};
}
module.exports={windowMenu};
