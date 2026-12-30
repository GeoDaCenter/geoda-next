// Classic ChicagoCCA, Explore > Conditional > Scatter Plot, ten quantiles per axis.
async function hundredCells({call,toolbar,drive,menu,save,reopen,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const current=async()=> (await state()).windows.find(w=>w.kind==='conditional'&&w.ready);
  const wait=async f=>{
    for(let i=0;i<360;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  const {view}=await call('geoda_view_open',{epoch,kind:'conditional',facet:'scatter',
    fields:['UND5','A5_19','A65_74','A75_84'],hm:'geoquantile',hk:10,vm:'geoquantile',vk:3,slopes:true});
  const {id}=view;
  await drive('study',async()=>{
    const q=s=>document.querySelector('.m20 '+s);
    const wait=async f=>{
      for(let i=0;i<250;i++){if(f())return;await new Promise(r=>setTimeout(r,25))}
      throw Error(String(f)+' '+document.querySelector('.m20')?.innerText.slice(0,280));
    };
    await wait(()=>q('[data-panel="29"]'));
    q('.xp-area').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,button:2,cancelable:true}));
    await wait(()=>q('[data-submenu="Vertical Bins Breaks"]'));
    q('[data-submenu="Vertical Bins Breaks"]').click();
    await wait(()=>q('[data-setting="Vertical Bins Breaks classes"]'));
    const select=q('[data-setting="Vertical Bins Breaks classes"]');
    select.value='10';select.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>q('[data-panel="99"]'));
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    const box=q('.xp-area').getBoundingClientRect();
    if(!q('[data-panel="92"]').disabled||box.width<1200||box.height<1100)throw Error('Dense grid '+JSON.stringify(box));
  },'hundredCells369');
  const {summary}=await wait(async()=>{const v=await current();return v?.summary.cells.length===100&&v});
  const {cells,counts,horizontalDividers}=summary;
  // Bottom cell 92 is O'Hare (968,767) and Edison Park (959,598).
  // Derive 169/9 from the rows because Classic clips the leading digit.
  if(counts[91]!==2||Math.abs(cells[91].slope-169/9)>1e-8)throw Error('Cell 92');
  const slopes=[9,8,90,91].map(i=>cells[i].slope?.toFixed(3));
  if(slopes.join()!=='0.512,0.724,0.496,18.778'||counts.reduce((a,b)=>a+b)!==77||
     horizontalDividers.join()!=='731,1011.5,1299.5,1527,1778.5,2256,2592,3355.5,4194')throw Error(JSON.stringify({slopes,horizontalDividers,counts}));
  const linked=await call('geoda_class_select',{epoch,id,revision:(await state()).revision,categories:[91,92,93],mode:'replace'});
  if(linked.selectedCount!==counts[90]+counts[91])throw Error('Bottom row');
  const png=await call('geoda_plot_image',{epoch,id,part:'plot'});
  if(png.width<1150||png.height<1100)throw Error('Clipped export '+png.width+'x'+png.height);
  if(capture)await capture('deciles','.m20 [data-panel="99"]');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  const restored=await wait(current);
  if(restored.summary.counts.join()!==counts.join()||restored.id===id)throw Error('Restored grid');
  return {slopes,horizontalDividers,nonempty:counts.filter(Boolean).length,selected:linked.selectedCount,png:[png.width,png.height],restored:true};
}
module.exports={hundredCells};
