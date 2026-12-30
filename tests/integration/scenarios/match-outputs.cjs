async function matchOutputs({call,toolbar,menu,drive,capture,exportPair,exportFormat}){
  const name=menu?'ChicagoSDOH':'Carjackings',n=menu?791:1412;
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,name);
  if(menu)await toolbar(()=>{localStorage.setItem('geoda-next.language','zh');window.dispatchEvent(new Event('geoda-next.language'))});
  const fields=menu?['ChldPvt14','EP_CROWD','EP_UNINSUR']:['Beat'];
  const {view}=await call('geoda_view_open',{epoch,kind:'neighborMatch',fields,epsg:4326,thiessen:!menu});
  const state=()=>call('geoda_workspace_state',{});
  const wait=async(f,label)=>{
    for(let i=0;i<500;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error(label||String(f));
  };
  const shape=(method,args={})=>call('geoda_geometry',{epoch,method,...args});
  const method=menu?'centroid':'thiessen';
  const preview=await shape(method,{limit:25});
  if(preview.total!==n||preview.rows.some(r=>!Number.isFinite(r.x+r.y)||!menu&&r.ring.length<4))throw Error('Geometry preview');
  const invoke=step=>drive('study',async step=>{
    const action=step.split(':')[1],root=document.querySelector('[data-study=neighborMatch]'),q=s=>root.querySelector(s);
    const wait=async f=>{
      for(let i=0;i<400;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('[role=alert]')?.textContent);
    };
    if(action==='commit'){
      q('dialog button[type=submit]').click();return;
    }
    if(q('[data-shape-layer=thiessen]')?.checked)await wait(()=>+q('[data-cells]')?.dataset.cells===1412);
    q('.nm-side svg').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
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
  },'matchOutputs321:'+step);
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
  await shape('mean',{saveAs:'shp',filename:'Mean321',createProject:true});
  await table('pair');
  await exportPair(wait,'Mean321.zip','PK');
  await table('close');
  if((await state()).epoch!==epoch)throw Error('Export replaced source');
  const mean=await shape('mean',{limit:25});
  const label=await invoke('meanFields');
  if(capture)await capture('coordinates','[data-study=neighborMatch] dialog[open]');
  await invoke('commit');
  await wait(async()=>{try{return (await state()).epoch!==epoch}catch{return false}},'Coordinate edit');
  const next=(await state()).epoch;
  const values=await call('geoda_table_read',{epoch:next,fields:['COORD_X'],limit:25});
  if(values.rows.some((r,i)=>r.values[0]!==mean.rows[i].x)||(await state()).columns.includes('COORD_Y'))throw Error('Single axis');
  const req=menu?{method:'centroid',yField:'CentroidY'}:{method:'thiessen',duplicateField:'DUPS'};
  const saved=await call('geoda_geometry',{epoch:next,...req});
  if(saved.rows!==n||saved.epoch===next)throw Error('Geometry write');
  return {file,label,n,counts:view.summary.counts,columns:saved.fields};
}
module.exports={matchOutputs};
