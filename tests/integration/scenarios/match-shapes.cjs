async function matchShapes({call,toolbar,menu,drive,capture}){
  const polygons=!!menu,n=polygons?791:7;
  const start=await require('./classic-menus.cjs').sample(toolbar,call,polygons?'ChicagoSDOH':'SevenPoints');
  const epoch=polygons?start:(await call('geoda_points_from_table',{epoch:start,name:'Coordinates',x:'X',y:'Y'})).epoch;
  if(menu)await toolbar(()=>{localStorage.setItem('geoda-next.language','zh');window.dispatchEvent(new Event('geoda-next.language'))});
  const fields=polygons?['ChldPvt14','EP_CROWD','EP_UNINSUR']:['X'];
  const {view}=await call('geoda_view_open',{epoch,kind:'neighborMatch',fields,neighborCount:polygons?6:2,epsg:4326,spanningTree:true,treeColor:'#da750e',treeWidth:'strong',thiessen:!polygons});
  const id=view.id;
  const got=await drive('study',async()=>{
    const root=document.querySelector('[data-study=neighborMatch]'),q=s=>root.querySelector(s),all=s=>Array.from(root.querySelectorAll(s));
    const wait=async f=>{
      for(let i=0;i<350;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('[role=alert]')?.textContent);
    };
    const open=async name=>{
      q('.nm-side svg').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
      const page=()=>q('[data-submenu="'+name+'"]');
      await wait(()=>page()?.offsetWidth);
      page().click();
    };
    await wait(()=>q('[data-tree-edges]'));
    const tree=q('[data-geometry=tree]');
    if(tree.getAttribute('stroke')!=='#da750e'||tree.getAttribute('stroke-width')!=='2')throw Error('Tree style');
    await open('Thiessen Polygons');
    await wait(()=>q('[data-shape-layer=thiessen]')?.offsetWidth);
    const disabled=q('[data-shape-layer=thiessen]').disabled;
    if(!disabled)await wait(()=>q('[data-cells]'));
    await open('Shape Centers');
    const toggle=k=>q('[data-shape-layer='+k+']');
    await wait(()=>toggle('mean')?.offsetWidth);
    const label=toggle('mean').parentNode.textContent;
    toggle('mean').click();toggle('centroid').click();
    await wait(()=>q('[data-geometry=centroid]')&&q('[data-geometry=mean]'));
    const numbers=k=>all('[data-geometry='+k+'] circle');
    const mean=numbers('mean'),centroids=numbers('centroid');
    const offsets=mean.filter((e,i)=>Math.hypot(e.cx.baseVal.value-centroids[i].cx.baseVal.value,e.cy.baseVal.value-centroids[i].cy.baseVal.value)>.01).length;
    q('[data-match-card]').click();
    return {label,disabled,mean:mean.length,centroids:centroids.length,offsets,edges:+q('[data-tree-edges]').dataset.treeEdges,cells:+(q('[data-cells]')?.dataset.cells||0)};
  },'matchShapes320');
  if(got.disabled!==polygons||got.edges!==n-1||got.cells!==(polygons?0:n)||got.mean!==n||got.centroids!==n||(got.offsets>0)!==polygons||
    got.label!==(polygons?'显示平均中心':'Display Mean Centers'))throw Error(JSON.stringify(got));
  for(let i=0;i<200;i++){
    const state=await call('geoda_workspace_state',{}),o=state.windows.find(w=>w.id===id)?.options;
    if(o?.meanCenters&&o.centroids&&o.spanningTree&&state.selectedCount===view.summary.counts[0].n){
      if(capture)await capture('shapes','[data-study=neighborMatch] .nm-canvas');
      return {...got,selected:state.selectedCount};
    }
    await new Promise(r=>setTimeout(r,20));
  }
  throw Error('Style state or brushing not received');
}
module.exports={matchShapes};
