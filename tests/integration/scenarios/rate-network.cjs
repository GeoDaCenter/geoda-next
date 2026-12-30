async function rateNetwork({call,toolbar,drive,menu,capture,save,reopen}){
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Ceara');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<380;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  for(const kind of ['queen','rook'])await call('geoda_weights',{epoch,action:'create',name:kind+'399',kind});
  const fields=['acu_zik_3q','pop_zikv'];
  const {view}=await call('geoda_view_open',{epoch,kind:'spatialrate',fields,weightsName:'queen399'});
  const rows=async id=>{
    const page=async offset=>(await call('geoda_analysis_rows',{epoch,id,offset,limit:100})).rows;
    return [...await page(0),...await page(100)];
  };
  const before=await rows(view.id);
  const ui=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=spatialrate] '+s);
    const wait=async f=>{
      for(let i=0;i<350;i++){if(f())return;await new Promise(r=>setTimeout(r,25))}
      throw Error(String(f)+' '+document.body.innerText.slice(-310));
    };
    await wait(()=>q('[data-rate-map]'));
    q('[data-rate-map]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:115,clientY:125}));
    await wait(()=>q('[data-rate-network]'));
    q('[data-rate-network] summary').click();
    const matrix=q('[data-graph-matrix]');
    if(matrix.value!=='queen399'||!q('[data-connect=hideMap]').disabled)throw Error('Initial weight');
    matrix.value='rook399';
    matrix.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>q('[data-graph-matrix]').value==='rook399');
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
    const popup=q('[data-rate-popup]');
    const luminance=s=>s.match(/\d+/g).slice(0,3).reduce((sum,v,i)=>sum+[.3,.59,.11][i]*v,0);
    const background=luminance(getComputedStyle(popup).backgroundColor);
    if(Math.abs(luminance(getComputedStyle(popup).color)-background)<100||
       background<90&&path.getAttribute('stroke')==='#373737')throw Error('Low map contrast');
    return q('[data-rate-network] summary').textContent;
  },'rateNetwork399');
  if(ui!==(menu?'空间连接':'Connectivity'))throw Error(ui);
  const fitted=async()=> (await state()).windows.find(w=>w.kind==='spatialrate');
  const network=await wait(async()=>{const w=await fitted();return w?.options?.mapGraph?.hideMap&&w});
  if(network.summary.mapGraph.edges!==468||network.weightSources.slice().sort().join()!=='queen399,rook399')throw Error('Weights dependency');
  if(capture)await capture('edges','[data-rate-map] [data-graph-edges]');
  const {view:updated}=await call('geoda_view_update',{epoch,id:view.id,mapGraph:{matrix:'queen399',hideMap:false,showNeighbors:true}});
  if(updated.summary.mapGraph.edges!==500||updated.options.weightsName!=='queen399')throw Error('Matrix switch '+JSON.stringify([updated.options,updated.summary.mapGraph,updated.weightSources]));
  if(before.length!==184||JSON.stringify(before)!==JSON.stringify(await rows(view.id)))throw Error('Changed rates');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  const restored=await wait(async()=>{const w=await fitted();return w?.summary?.mapGraph?.ready&&w});
  epoch=(await state()).epoch;
  if(restored.summary.mapGraph.edges!==500||restored.options.mapGraph.matrix!=='queen399'||!restored.options.mapGraph.showNeighbors||
    JSON.stringify(before)!==JSON.stringify(await rows(restored.id)))throw Error('Restore');
  return {ui,links:network.summary.mapGraph.edges,restored:restored.summary.mapGraph.edges,rates:before.length};
}
module.exports={rateNetwork};
