async function timedGeary({call,toolbar,menu,drive,capture}){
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
  if(menu)menu('Space','gearyLocal');
  else{
    await toolbar(()=>document.querySelector('[data-tool=lisa-menu]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=gearyLocal]')));
    await toolbar(()=>document.querySelector('[data-command=gearyLocal]').click());
  }
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=gearyLocal] '+s);
    const wait=async f=>{for(let i=0;i<250;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f)+' '+q('[role=alert]')?.textContent)};
    await wait(()=>q('#lisa27-variable'));
    const field=q('#lisa27-variable');
    field.value='p_PHA00';field.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>field.selectedOptions[0]?.text==='p_PHA (2010)'&&field.size===12);
    q('#lisa26-next').click();await wait(()=>q('#lisa26-show-significance'));
    if(q('#lisa26-show-scatter')||!q('#lisa26-show-cluster').checked)throw Error('Output options');
    q('#lisa26-show-significance').click();await wait(()=>q('#lisa26-show-significance').checked);
    q('#lisa26-run').click();await wait(()=>q('[data-lisa-cluster="4"]'));
    if(!q('.lisa-bar h3').textContent.includes('C_p_PHA (2010) (999 '))throw Error(q('.lisa-bar h3').textContent);
  },'timedGeary311');
  const child=await wait(async()=>(await state()).windows.find(w=>w.role==='significance'&&w.ready));
  const {id,sourceId}=child;
  const source=async()=>(await state()).windows.find(w=>w.id===sourceId);
  const counts=(await source()).summary.counts;
  if(counts.join()!=='443,53,50,5,19'||child.summary.cuts.join()!=='443,83,34,10'||!child.summary.sync)throw Error(JSON.stringify([counts,child]));
  const buttons=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-linked-lisa] '+s);
    const wait=async f=>{for(let i=0;i<200;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
    const tools=Array.from(q('.cart-tools').querySelectorAll('button'),b=>b.title||b.getAttribute('aria-label'));
    if(tools.length!==10||tools.some(x=>!x))throw Error(JSON.stringify(tools));
    q('.lm-canvas svg').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await wait(()=>q('[data-submenu=connectivity]'));q('[data-submenu=connectivity]').click();
    await wait(()=>q('[data-connect=showGraph]'));q('[data-connect=showGraph]').click();
    await wait(()=>q('[data-graph-edges]'));q('[data-back]').click();
    await wait(()=>q('[data-submenu=time]')?.getClientRects().length);q('[data-submenu=time]').click();
    await wait(()=>q('[data-lisa-sync]')?.checked);q('[data-lisa-sync]').click();
    await wait(()=>!q('[data-lisa-sync]'));
    return tools;
  },'lisaGraph298');
  const target=(main=false)=>call('geoda_lisa_navigate',{epoch,id:main?sourceId:id,map:main?'cluster':'significance'});
  await wait(async()=> (await source()).options.sync===false);
  await seek(2);
  const held=(await state()).windows.find(w=>w.id===id);
  if(!held.title.includes('C_p_PHA (2010)')||held.summary.sync!==false||(await source()).fields[0]!=='p_PHA10')throw Error('Pin');
  const edges=(await target()).connectivity.edges;
  if(edges!==1653||(await target(true)).connectivity.showGraph)throw Error('Edges '+edges);
  if(capture)await capture('graph','[data-linked-lisa]');
  const {view}=await call('geoda_view_update',{epoch,id,sync:true});
  if(view.fields[0]!=='p_PHA20'||!view.title.includes('C_p_PHA (2020)')||!view.summary.sync||(await target()).connectivity.edges!==edges)throw Error('Resume '+JSON.stringify(view));
  await seek(1);
  await wait(async()=> (await state()).windows.some(w=>w.id===id&&w.ready&&w.title.includes('(2010)')));
  if((await source()).summary.counts.join()!==counts.join())throw Error('Return to 2010');
  return {counts,cuts:child.summary.cuts,buttons,edges,pinned:held.title,resumed:view.title};
}
module.exports={timedGeary};
