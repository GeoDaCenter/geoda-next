async function verticalLisa({call,toolbar,menu,drive,capture,save,reopen}){
  const start=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<400;i++){
      const r=await f();if(r)return r;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error(String(f));
  };
  const epoch=start;
  const {view:parent}=await call('geoda_view_open',{epoch,kind:'lisa26',fields:['p_PHA10'],cluster:true,significance:false});
  await drive('study',async()=>{
    const q=s=>document.querySelector(s);
    const wait=async f=>{for(let i=0;i<200;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
    const set=(s,v)=>{q(s).value=v;q(s).dispatchEvent(new Event('change',{bubbles:true}))};
    q('[data-lisa-trigger]').click();
    await wait(()=>q('#lisa26-conditional'));q('#lisa26-conditional').click();
    await wait(()=>q('[data-lisa-variables]'));
    set('#lisa26-Horizontal','');await wait(()=>q('#lisa26-split').disabled);
    set('#lisa26-Vertical','Region');await wait(()=>!q('#lisa26-split').disabled);
    if(!q('[data-conditional-window]').checked)throw Error('Inline');
    q('#lisa26-split').click();
  },'verticalLisa303');
  const child=async()=>(await state()).windows.find(w=>w.role==='conditionalLisa'&&w.ready);
  const {id,summary}=await wait(child);
  if(summary.cols!==1||summary.rows!==3||summary.axes[0].breaks.join()!=='4,7'||summary.axes[0].ticks.join()!=='3.5,7.5')throw Error(JSON.stringify(summary));
  const result=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-conditional-lisa] '+s);
    const wait=async f=>{for(let i=0;i<200;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
    q('[data-lisa-trigger]').click();await wait(()=>q('[data-submenu=v]'));
    if(!q('[data-submenu=h]').disabled)throw Error('X enabled');
    q('[data-submenu=v]').click();await wait(()=>q('[data-break-method=unique]'));
    q('[data-break-method=unique]').click();await wait(()=>q('[data-lisa-bin="7"]'));
    for(const cell of q('.lm-matrix').querySelectorAll('.lisa-cell')){
      if(cell.querySelector('svg').getBoundingClientRect().height>cell.clientHeight)throw Error('Clipped map');
    }
    return [...q('.lm-y').querySelectorAll('[data-axis-break]')].sort((a,b)=>a.getBoundingClientRect().top-b.getBoundingClientRect().top).map(e=>e.textContent);
  },'conditionalBins302');
  if(result.join()!=='8,7,6,5,4,3,2,1')throw Error(result.join());
  const verify=async()=>{
    const w=await wait(child);
    const first=await call('geoda_lisa_map',{epoch:(await state()).epoch,id:w.id,map:'cluster',output:'rows',cell:0});
    if(first.matches!==121||first.conditional.groups.map(g=>g.label).join()!==result.join())throw Error(JSON.stringify(first.conditional));
    return w;
  };
  await verify();
  if(capture)await capture('region','[data-conditional-lisa]');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  const restored=await verify();
  if(restored.sourceId===parent.id||restored.id===id)throw Error('Old project');
  return {result,restored:restored.summary.recipe};
}
module.exports={verticalLisa};
