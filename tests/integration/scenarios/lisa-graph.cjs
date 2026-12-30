async function lisaGraph({call,toolbar,menu,drive,capture}){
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
  const {view:parent}=await call('geoda_view_open',{epoch,kind:'lisa26',fields:['p_PHA10'],cluster:true,significance:true});
  const {id}=await wait(async()=>(await state()).windows.find(w=>w.sourceId===parent.id&&w.ready));
  const target=(connectivity,main=false)=>call('geoda_lisa_navigate',{epoch,id:main?parent.id:id,map:main?'cluster':'significance',...(connectivity&&{connectivity})});
  const png=()=>call('geoda_lisa_map',{epoch,id,map:'significance',output:'png'});
  for(const settings of [{hideMap:true},{thickness:'huge'},{edgeColor:'orange'}]){
    if(await target(settings).then(()=>true,()=>false))throw Error('Invalid connectivity');
  }
  const baseline=await png();
  const revision=(await state()).revision;
  const {rows}=await call('geoda_table_read',{epoch,fields:['ID'],limit:1});
  if(+rows[0].values[0]!==20001)throw Error('Expected Abejones');
  await call('geoda_selection',{epoch,revision,keys:[rows[0].key],mode:'replace'});
  const label=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-linked-lisa] '+s);
    const wait=async f=>{for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f)+' '+q('[role=alert]')?.textContent)};
    await wait(()=>q('[data-marked=true]'));
    q('.lm-canvas svg').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await wait(()=>q('[data-submenu=connectivity]'));
    const item=q('[data-submenu=connectivity]'),title=item.textContent;
    item.click();
    const check=k=>q('[data-connect='+k+']');
    await wait(()=>check('showNeighbors'));
    if(!check('hideMap').disabled||!check('thickness').disabled||!check('neighborFill').disabled)throw Error('Initial layout');
    check('showNeighbors').click();
    await wait(()=>q('[data-graph-neighbor]'));
    if(check('neighborFill').disabled||!check('edgeColor').disabled)throw Error('Mode dependencies');
    check('showGraph').click();
    await wait(()=>q('[data-graph-edges]'));
    const thickness=check('thickness');
    thickness.value='strong';thickness.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>q('[data-graph-edges]').getAttribute('stroke-width')==='2');
    return title;
  },'lisaGraph298');
  if(label!==(menu?'空间连接':'Connectivity'))throw Error('Translation '+label);
  const one=(await target()).connectivity;
  if(one.edges!==6||one.neighbors!==6||one.thickness!=='strong')throw Error(JSON.stringify(one));
  const main=await target(null,true);
  if(main.connectivity.showGraph||main.connectivity.showNeighbors)throw Error('Shared display');
  const graph=(await target({hideMap:true,showNeighbors:false,edgeColor:'#286793',thickness:'normal'})).connectivity;
  // OaxacaOaxacaQ178.gal: 3306 directed Queen entries, symmetric.
  if(graph.edges!==1653||!graph.hideMap)throw Error(JSON.stringify(graph));
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-linked-lisa] '+s);
    if(q('[data-graph-edges]').getAttribute('stroke')!=='#286793'||q('[data-slot]').getAttribute('opacity')!=='0')throw Error('Graph only');
    q('[data-lisa-trigger]').click();
  },'lisaGraph298');
  if(capture)await capture('graph','[data-linked-lisa]');
  const image=await png();
  const off=(await target({showGraph:false})).connectivity;
  if(off.hideMap||off.edges||image.selected!==1||image.base64===baseline.base64||image.base64===(await png()).base64)throw Error('Graph image');
  const {revision:base}=await state();
  await call('geoda_lisa_select',{epoch,id,revision:base,scope:'cores',mode:'replace'});
  const source=(await target({showNeighbors:true,selectedOutline:'#941027',neighborFill:'#aec5ee'},true)).connectivity;
  if(source.neighbors!==252||(await state()).selectedCount!==116)throw Error(JSON.stringify(source));
  return {label,edges:graph.edges,single:one.neighbors,neighbors:source.neighbors};
}
module.exports={lisaGraph};
