async function referenceNetwork({call,toolbar,drive,menu,capture,save,reopen}){
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Ceara');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<380;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  for(const kind of ['queen','rook'])await call('geoda_weights',{epoch,action:'create',name:kind+'401',kind});
  const fields=['acu_zik_3q','pop_zikv'];
  const {view}=await call('geoda_view_open',{epoch,kind:'eb',fields,referenceRate:'rate',mapGraph:{matrix:'queen401',showGraph:true}});
  const child=async()=>(await state()).windows.find(w=>w.role==='referenceRate'&&w.ready);
  const parent=async()=>(await state()).windows.find(w=>w.kind==='eb'&&w.ready);
  const peer=await wait(child);
  if(peer.sourceId!==view.id||peer.options.mapGraph||view.summary.mapGraph.edges!==500)throw Error('Inherited parent graph');
  const rows=async id=>{
    const page=async offset=>(await call('geoda_analysis_rows',{epoch,id,offset,limit:100})).rows;
    return [...await page(0),...await page(100)];
  };
  const before=await rows(peer.id);
  const ui=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=mapOutput] '+s);
    const wait=async f=>{
      for(let i=0;i<350;i++){if(f())return;await new Promise(r=>setTimeout(r,25))}
      throw Error(String(f)+' '+document.body.innerText.slice(-310));
    };
    await wait(()=>q('[data-rate-map]'));
    q('[data-rate-map]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:115,clientY:125}));
    await wait(()=>q('[data-submenu=Connectivity]'));
    const button=q('[data-submenu=Connectivity]');
    button.click();
    await wait(()=>q('[data-graph-matrix]'));
    const matrix=q('[data-graph-matrix]');
    if(!q('[data-connect=hideMap]').disabled)throw Error('Initial weight');
    matrix.value='rook401';
    matrix.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>q('[data-graph-matrix]').value==='rook401');
    q('[data-connect=showGraph]').click();
    await wait(()=>q('[data-graph-edges]'));
    const path=q('[data-graph-edges]');
    const segments=path.getAttribute('d').slice(1).split('M');
    const svg=q('[data-rate-map]').viewBox.baseVal;
    if(segments.length!==468||segments.some(s=>{
      const a=s.split(/[L,]/).map(Number);
      return a.length!==4||a.some((v,i)=>!Number.isFinite(v)||v<0||v>(i%2?svg.height:svg.width));
    }))throw Error('Invalid graph geometry');
    q('[data-connect=hideMap]').click();
    await wait(()=>+q('[data-slot]').getAttribute('opacity')===0);
    return button.textContent;
  },'referenceNetwork401');
  const hidden=await wait(async()=>{const w=await child();return w?.options.mapGraph?.hideMap&&w});
  if(hidden.summary.mapGraph.edges!==468||hidden.weightSources.join()!=='rook401')throw Error('Child graph');
  if(capture)await capture('reference','[data-rate-map] [data-graph-edges]');
  const edit=options=>call('geoda_view_update',{epoch,id:peer.id,...options});
  for(const options of [{mapGraph:{matrix:'unknown'}},{classes:3}]){
    if(await edit(options).then(()=>true,()=>false))throw Error('Invalid update');
  }
  const {view:updated}=await edit({mapGraph:{thickness:'strong',edgeColor:'#1155ac'}});
  if(updated.version!==peer.version+1||!updated.options.mapGraph.hideMap||updated.summary.mapGraph.edges!==468||
    (await parent()).version!==view.version||JSON.stringify(before)!==JSON.stringify(await rows(peer.id)))throw Error('Changed rates');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  const restored=await wait(async()=>{const w=await child();return w?.summary?.mapGraph?.ready&&w});
  epoch=(await state()).epoch;
  const source=await wait(parent);
  if(restored.summary.mapGraph.edges!==468||!restored.options.mapGraph.hideMap||
    restored.options.mapGraph.edgeColor!=='#1155ac'||source.id!==restored.sourceId||source.summary.mapGraph.edges!==500||
    source.options.mapGraph.hideMap||JSON.stringify(before)!==JSON.stringify(await rows(restored.id)))throw Error('Restore');
  const {view:cleared}=await call('geoda_view_update',{epoch,id:restored.id,mapGraph:{}});
  if(cleared.options.mapGraph||cleared.summary.mapGraph||(await parent()).summary.mapGraph.edges!==500)throw Error('Reset');
  return {ui,source:source.summary.mapGraph.edges,reference:restored.summary.mapGraph.edges,rates:before.length};
}
module.exports={referenceNetwork};
