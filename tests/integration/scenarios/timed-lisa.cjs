async function timedLisa({call,toolbar,menu,drive,capture}){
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
  await call('geoda_time_group',{epoch,name:'p_PHA',fields:['p_PHA00','p_PHA10','p_PHA20'],labels});
  const seek=index=>call('geoda_time_seek',{epoch,index});
  await seek(1);
  const {view:parent}=await call('geoda_view_open',{epoch,kind:'lisa26',fields:['p_PHA10'],cluster:true,significance:false,sync:true});
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-lisa-results] '+s);
    const wait=async f=>{for(let i=0;i<180;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
    q('[data-lisa-trigger]').click();await wait(()=>q('#lisa-time-menu'));q('#lisa-time-menu').click();
    await wait(()=>q('[data-lisa-sync]')?.checked);
    q('[data-back]').click();await wait(()=>q('#lisa26-conditional').getClientRects().length);
    q('#lisa26-conditional').click();await wait(()=>q('[data-lisa-variables]'));
    const x=q('#lisa26-Horizontal'),y=q('#lisa26-Vertical');
    if(x.selectedOptions[0].textContent!=='p_PHA (2000–2020)'||q('[data-axis-time=Horizontal]').value!=='p_PHA10')throw Error(x.selectedOptions[0].textContent);
    y.value='Region';y.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>q('#lisa26-Vertical-method'));q('#lisa26-split').click();
  },'timedLisa306');
  const check=async(year,axis)=>{
    const windows=(await state()).windows;
    const source=windows.find(w=>w.id===parent.id);
    const map=windows.find(w=>w.role==='conditionalLisa'&&w.ready);
    if(!map||!source||map.fields[0]!=='p_PHA'+year.slice(-2)||map.summary.axes[0].field!=='p_PHA'+axis.slice(-2))return;
    if(!map.title.includes('p_PHA ('+axis+')')||!map.title.includes('p_PHA ('+year+')'))throw Error(map.title);
    const ticks=map.summary.axes[0].ticks.map(v=>v.toFixed(3)).join();
    const counts=source.summary.counts.join();
    if(ticks!==(axis==='2010'?'46.725,64.698':'72.610,81.704')||
       counts!==(year==='2010'?'454,40,48,12,16':'416,52,71,15,16'))throw Error(JSON.stringify({year,axis,ticks,counts}));
    return {id:map.id,counts,ticks};
  };
  const first=await wait(()=>check('2010','2010'));
  await seek(2);
  const next=await wait(()=>check('2020','2020'));
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-conditional-lisa] '+s);
    const wait=async f=>{for(let i=0;i<140;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
    q('[data-lisa-trigger]').click();await wait(()=>q('[data-submenu=time]'));q('[data-submenu=time]').click();
    await wait(()=>q('[data-axis-sync=syncX]')?.checked);q('[data-axis-sync=syncX]').click();
  },'conditionalBins302');
  await wait(async()=>(await state()).windows.find(w=>w.id===parent.id)?.options.syncX===false);
  await seek(1);const pinned=await wait(()=>check('2010','2020'));
  if(capture)await capture('pinned','[data-conditional-lisa]');
  await call('geoda_view_update',{epoch,id:next.id,syncX:true});
  const reset=await wait(()=>check('2010','2010'));
  if([first,next,pinned].some(s=>s.id!==reset.id))throw Error('Child replaced');
  return {first,next,pinned,reset};
}
module.exports={timedLisa};
