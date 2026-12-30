async function networkMap({call,toolbar,menu,drive,capture,save,reopen}){
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Ceara');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<400;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  const weights=(action,name,opts={})=>call('geoda_weights',{epoch,action,name,...opts});
  await weights('create','Rook398',{kind:'rook'});
  await weights('create','Queen398',{kind:'queen'});
  const queen=await weights('inspect','Queen398',{limit:1});
  const rook=await weights('inspect','Rook398',{limit:1});
  const edges=queen.entry.summary.links/2,first=queen.rows[0];
  const select=async keys=>call('geoda_selection',{epoch,revision:(await state()).revision,mode:'replace',keys});
  const {view:co}=await call('geoda_view_open',{epoch,kind:'colocation',fields:['zika_d','mic_d']});
  const act=step=>drive('study',async step=>{
    const q=s=>document.querySelector('[data-study=colocation] '+s);
    const wait=async f=>{for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,25))}throw Error(String(f)+' '+document.body.innerText.slice(-200))};
    const path=()=>q('[data-graph-edges]');
    if(step.endsWith(':activate')){
      await wait(()=>q('svg[data-panel]'));
      q('svg[data-panel]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:122,clientY:122}));
      await wait(()=>q('[data-submenu=Connectivity]'));
      q('[data-submenu=Connectivity]').click();
      await wait(()=>q('[data-graph-matrix]'));
      if(q('[data-graph-matrix]').value!=='Queen398'||!q('[data-connect=thickness]').disabled)throw Error('Initial menu');
      q('[data-connect=showGraph]').click();
      await wait(path);
      if(!q('[data-connect=neighborFill]').disabled)throw Error('Neighbor controls');
      const size=q('[data-connect=thickness]');
      size.value='strong';size.dispatchEvent(new Event('change',{bubbles:true}));
      await wait(()=>path().getAttribute('stroke-width')==='2');
      return path().getAttribute('d').split('M').length-1;
    }
    if(step.endsWith(':neighbors')){
      q('[data-connect=showNeighbors]').click();
      await wait(()=>q('[data-neighbor=true]'));
      return document.querySelectorAll('[data-study=colocation] [data-neighbor=true]').length;
    }
    return +path().dataset.graphEdges;
  },'networkMap398:'+step);
  if(await act('activate')!==edges)throw Error('All links');
  const graph=async(id,n)=>wait(async()=>{
    const w=(await state()).windows.find(w=>w.id===id);
    return w?.summary?.mapGraph?.edges===n&&w;
  });
  await select([first.key]);
  await graph(co.id,first.neighbors);
  if(await act('selected')!==first.neighbors||await act('neighbors')!==first.neighbors)throw Error('Selected links');
  if(capture)await capture('connection','[data-neighbor=true]');
  await select([]);
  await graph(co.id,edges);
  const {view:map}=await call('geoda_view_open',{epoch,kind:'mapView',fields:['gdp'],style:'geoquantile',
    mapGraph:{matrix:'Rook398',showGraph:true,edgeColor:'#143683',hideMap:true}});
  const update=async(id,mapGraph)=>(await call('geoda_view_update',{epoch,id,mapGraph})).view;
  if(map.summary.mapGraph.edges!==rook.entry.summary.links/2||map.weightSources.join()!=='Rook398')throw Error('Pinned graph');
  for(const invalid of [{matrix:'Missing398'},{hideMap:true,showGraph:false},{thickness:'bold'}]){
    let rejected=false;try{await update(map.id,invalid)}catch{rejected=true}
    if(!rejected)throw Error('Accepted '+JSON.stringify(invalid));
  }
  const edited=await update(map.id,{showGraph:false,showNeighbors:true,neighborFill:'#ffdd11'});
  if(edited.options.mapGraph.hideMap||edited.options.mapGraph.edgeColor!=='#143683')throw Error('Patch');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  const restored=await wait(async()=>{
    const s=await state();
    return s.epoch!==epoch&&s.windows.filter(w=>w.summary?.mapGraph?.ready).length===2&&s;
  });
  epoch=restored.epoch;
  const maps=restored.windows.filter(w=>w.options?.mapGraph);
  const a=maps.find(w=>w.kind==='colocation'),b=maps.find(w=>w.kind==='mapView');
  if(a.summary.mapGraph.edges!==edges||a.options.mapGraph.thickness!=='strong'||b.options.mapGraph.matrix!=='Rook398'||
    b.options.mapGraph.neighborFill!=='#ffdd11'||restored.activeWeights!=='Queen398')throw Error('Lost graph');
  const reset=await update(a.id,{});
  if(reset.options.mapGraph||reset.weightSources?.length)throw Error('Release');
  return {edges,rook:map.summary.mapGraph.edges,focus:first.neighbors,restored:maps.length};
}
module.exports={networkMap};
