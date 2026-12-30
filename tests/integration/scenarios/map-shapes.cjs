async function mapShapes({call,toolbar,menu,drive,capture,exportFormat}){
  const name=menu?'ChicagoCCA':'Carjackings',n=menu?77:1412;
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,name);
  if(menu)await toolbar(()=>{localStorage.setItem('geoda-next.language','zh');window.dispatchEvent(new Event('geoda-next.language'))});
  const fields=menu?['TOT_POP']:['Beat'];
  const open=options=>call('geoda_view_open',{epoch,kind:'mapView',fields,style:'geoquantile',k:4,...options});
  if(menu&&await open({thiessen:true}).then(()=>true,()=>false))throw Error('Polygon Thiessen');
  const {view}=await open({spanningTree:true,treeColor:'#da750e',treeWidth:'strong',thiessen:!menu,basemap:menu?'earth':'none'});
  const state=()=>call('geoda_workspace_state',{});
  const wait=async(f,label)=>{
    for(let i=0;i<500;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error(label||String(f));
  };
  const shape=(method,args={})=>call('geoda_geometry',{epoch,method,...args});
  const method=menu?'centroid':'thiessen';
  const preview=await shape(method,{limit:25});
  if(preview.total!==n||preview.rows.some(r=>!Number.isFinite(r.x+r.y)||!menu&&r.ring.length<4))throw Error('Geometry preview');
  const stats=await drive('study',async()=>{
    const root=document.querySelector('[data-study=mapView]'),q=s=>root.querySelector(s);
    const wait=async f=>{
      for(let i=0;i<470;i++){if(f())return;await new Promise(r=>setTimeout(r,25))}
      throw Error(String(f)+' '+root.innerText.slice(-190));
    };
    const page=async name=>{
      q('svg[data-panel]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:215,clientY:160}));
      await wait(()=>q('[data-submenu="'+name+'"]')?.offsetWidth);
      q('[data-submenu="'+name+'"]').click();
    };
    await wait(()=>q('[data-tree-edges]'));
    const tree=q('[data-geometry=tree]');
    if(tree.getAttribute('stroke')!=='#da750e'||tree.getAttribute('stroke-width')!=='2')throw Error('Tree style');
    await page('Thiessen Polygons');
    await wait(()=>q('[data-shape-layer=thiessen]')?.offsetWidth);
    const disabled=q('[data-shape-layer=thiessen]').disabled;
    if(!disabled)await wait(()=>q('[data-cells]'));
    await page('Shape Centers');
    await wait(()=>q('[data-shape-layer=mean]')?.offsetWidth);
    const label=q('[data-shape-layer=mean]').parentElement.innerText;
    q('[data-shape-layer=mean]').click();
    q('[data-shape-layer=centroid]').click();
    await wait(()=>q('[data-geometry=centroid]')&&q('[data-geometry=mean]'));
    const mean=q('[data-geometry=mean]'),picker=q('[data-mean-border]');
    if(mean.getAttribute('stroke')!=='#ffffff'||!picker)throw Error('Missing default mean border');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(picker,'#ed4571');
    picker.dispatchEvent(new Event('input',{bubbles:true}));
    await wait(()=>q('[data-geometry=mean]').getAttribute('stroke')==='#ed4571');
    const circles=k=>Array.from(root.querySelectorAll('[data-geometry='+k+'] circle'));
    const a=circles('mean'),b=circles('centroid');
    const offsets=a.filter((c,i)=>Math.hypot(c.cx.baseVal.value-b[i].cx.baseVal.value,c.cy.baseVal.value-b[i].cy.baseVal.value)>.01).length;
    const control=q('svg[data-panel] [data-slot="0"]');
    if(!disabled&&Math.hypot(control.cx.baseVal.value-b[0].cx.baseVal.value,control.cy.baseVal.value-b[0].cy.baseVal.value)>.05)throw Error('Projection mismatch');
    return {label,disabled,offsets,mean:a.length,centroids:b.length,edges:Number(q('[data-tree-edges]').dataset.treeEdges),cells:Number(q('[data-cells]')?.dataset.cells||0)};
  },'mapShapes504');
  if(stats.disabled!==!!menu||stats.edges!==n-1||stats.cells!==(menu?0:n)||stats.mean!==n||stats.centroids!==n||
    !!stats.offsets!==!!menu||stats.label!==(menu?'显示平均中心':'Display Mean Centers'))throw Error(JSON.stringify(stats));
  await wait(async()=>{const win=(await state()).windows.find(w=>w.id===view.id);return win?.options.meanCenters&&win.options.centroids&&win.summary.shapesReady});
  const image=atob((await call('geoda_plot_image',{epoch,id:view.id,format:'svg'})).base64);
  if(!image.includes('data-geometry="centroid"')||!image.includes('data-geometry="mean"'))throw Error('Export without centers');
  const invoke=step=>drive('study',async step=>{
    const action=step.split(':')[1],root=document.querySelector('[data-study=mapView]'),q=s=>root.querySelector(s);
    const wait=async f=>{
      for(let i=0;i<400;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('[role=alert]')?.textContent);
    };
    if(action==='commit'){
      q('dialog button[type=submit]').click();return;
    }
    if(q('[data-shape-layer=thiessen]')?.checked)await wait(()=>+q('[data-cells]')?.dataset.cells===1412);
    q('svg[data-panel]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    const page=()=>q('[data-submenu="'+(action.startsWith('thiessen')?'Thiessen Polygons':'Shape Centers')+'"]');
    await wait(()=>page()?.offsetWidth);page().click();
    const target=()=>q('[data-shape-action='+action+']');
    await wait(()=>target()?.offsetWidth);
    target().click();
    if(action.endsWith('Fields')){
      await wait(()=>q('dialog[open]'));
      if(q('[data-shape-name=xField]').value!=='COORD_X'||q('[data-shape-name=yField]').value!=='COORD_Y')throw Error('Names');
      const boxes=root.querySelectorAll('dialog input[type=checkbox]');
      if(!boxes[0].checked||!boxes[1].checked)throw Error('Defaults');
      boxes[1].click();
      return q('dialog strong').textContent;
    }
  },'mapShapes504:'+step);
  const table=step=>drive('table',async step=>{
    const q=s=>document.querySelector(s);
    for(let i=0;i<250&&!q('#export-save:enabled');i++)await new Promise(r=>setTimeout(r,20));
    if(step==='close'){q('#export-cancel').click();return}
    if(step==='pair'){
      if(!q('#export-project:checked')||q('#export-format').value!=='shp')throw Error('Companion');
      return;
    }
    const el=q('#export-format');
    el.value='geojson';el.dispatchEvent(new Event('change',{bubbles:true}));
    await new Promise(requestAnimationFrame);
    return q('#export-name').value;
  },step);
  await invoke(method+'Save');
  const file=await table('format');
  const binary=await exportFormat(file+'.geojson',wait);
  const features=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(binary),c=>c.charCodeAt(0)))).features;
  if(features.length!==n||preview.rows.some(({key,x,y,ring},i)=>{
    const {id,geometry:g}=features[i];
    return key!==id||(menu?g.type!=='Point'||Math.hypot(g.coordinates[0]-x,g.coordinates[1]-y)>1e-10:
      g.type!=='Polygon'||g.coordinates[0].length!==ring.length||g.coordinates[0][0].join()!==ring[0].join());
  }))throw Error('Detached geometry mismatch');
  await table('close');
  const mean=await shape('mean',{limit:25});
  const label=await invoke('meanFields');
  if(capture)await capture('coordinates','[data-study=mapView] dialog[open]');
  await invoke('commit');
  await wait(async()=>{try{return (await state()).epoch!==epoch}catch{return false}},'Coordinate edit');
  const next=(await state()).epoch;
  const values=await call('geoda_table_read',{epoch:next,fields:['COORD_X'],limit:25});
  if(values.rows.some((r,i)=>r.values[0]!==mean.rows[i].x)||(await state()).columns.includes('COORD_Y'))throw Error('Single axis');
  return {stats,file,label,n};
}
module.exports={mapShapes};
