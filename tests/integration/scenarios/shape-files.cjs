// GeoDa I §2.3. Export coordinates and a 10-by-5 grid without activating them.
async function shapePage(step){
  const q=s=>document.querySelector(s);
  const wait=async f=>{
    for(let i=0;i<400;i++){if(f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f)+' '+(q('.tool-error')?.textContent||q('#shape-dialog')?.innerText||''));
  };
  const click=async s=>{await wait(()=>q(s)?.matches(':enabled'));q(s).click();await new Promise(requestAnimationFrame)};
  const set=async(s,v)=>{
    const el=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);
    el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
    await new Promise(requestAnimationFrame);
  };
  if(step==='back'){
    await click('#export-cancel');
    await wait(()=>q('#shape-x')?.value==='Longitude'&&q('#shape-y')?.value==='Latitude');
    await click('#shape-cancel');
    return;
  }
  if(step==='points'){
    await wait(()=>q('#shape-x'));
    if(q('#shape-x').offsetHeight<120||q('#shape-x').value!=='Longitude'||q('#shape-y').value!=='Latitude')throw Error('Lists');
    await set('#shape-x','Latitude');
    if(!q('#shape-save:disabled'))throw Error('Identical fields');
    await set('#shape-x','Longitude');
    await click('#point-preview');
    await wait(()=>q('#point-pattern')?.dataset.count==='1412');
    await set('#shape-name','Incidents226');
    const title=q('#shape-title').innerText;
    await click('#shape-save');
    await wait(()=>q('#export-format')?.value==='shp');
    await set('#export-format','geojson');
    if(q('#export-save').offsetWidth<10)throw Error('Hidden export');
    return title;
  }
  if(step==='grid'){
    await wait(()=>q('#shape-rows'));
    if(!q('[name=shape-source][value=manual]:checked')||!q('#shape-save:disabled')||!q('#shape-source:disabled'))throw Error('Default');
    await click('[name=shape-source][value=ascii]');
    const transfer=new DataTransfer();
    transfer.items.add(new File(['4 2 -87.9 41.6 -87.5 42'],'grid.txt'));
    q('#shape-ascii').files=transfer.files;
    q('#shape-ascii').dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>q('#shape-rows').value==='4'&&q('#shape-save:enabled'));
    if(!q('#shape-rows:disabled')||!q('#shape-bound-0:disabled'))throw Error('ASCII');
    await click('[name=shape-source][value=layer]');
    await set('#shape-rows','10');await set('#shape-columns','5');
    if(!q('#shape-source:enabled')||!q('#shape-count').innerText.includes('50'))throw Error('Extent');
    await set('#shape-name','Grid226');
    return q('#shape-title').innerText;
  }
  if(step==='gridSave'){
    await click('#shape-save');await wait(()=>q('#export-save:enabled'));
    await click('#export-cancel');
    if(q('#shape-rows').value!=='10'||q('#shape-columns').value!=='5'||q('#shape-source').value!=='0')throw Error('Grid lost');
    await click('#shape-save');await wait(()=>q('#export-format'));
    await set('#export-format','geojson');
    return;
  }
  if(step==='close'){
    await click('#export-cancel');
    if(q('#shape-cancel'))await click('#shape-cancel');
    return;
  }
  await wait(()=>q('#export-name')?.value===step);
  if(step==='Cells226'&&(!q('#export-project:checked')||!q('#export-proj4')))throw Error('Companion');
}
async function shapeFiles({call,menu,drive,toolbar,capture,exportFormat,exportPair,reopen}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Carjackings');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const start=await state();
  const wait=async(f,l)=>{
    for(let i=0;i<500;i++){if(await f())return;await new Promise(r=>setTimeout(r,30))}
    throw Error(l||String(f));
  };
  const page=step=>drive('table',shapePage,step);
  async function open(id){
    if(menu)return menu('Tools','table-'+id);
    await toolbar(()=>document.querySelector('[data-menu=Tools]').click());
    await toolbar(()=>document.querySelector('[data-command=shape]').click());
    if(id==='grid')await toolbar(()=>document.querySelector('[data-command=table-grid]').click());
    else await toolbar(()=>document.querySelector('[data-command=table-points]').click());
  }
  const read=async name=>JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(await exportFormat(name+'.geojson',wait)),c=>c.charCodeAt(0)))).features;
  await open('points');
  const points=await page('points');
  const features=await read('Incidents226');
  if(features.length!==1412||features.some(({id,geometry:g,properties:p})=>String(p.ID)!==id||g.type!=='Point'||
     p.Longitude!==g.coordinates[0]||p.Latitude!==g.coordinates[1]))throw Error('Coordinate mismatch');
  await page('back');
  await open('grid');
  const grid=await page('grid');
  if(points!==(menu?'新地图坐标':'New Map Coordinates')||grid!==(menu?'创建网格':'Creating Grid'))throw Error(points+grid);
  if(capture)await capture('table');
  await page('gridSave');
  const cells=await read('Grid226');
  const {boundsWgs84:b}=await call('geoda_project_info',{epoch});
  if(cells.length!==50||cells.some(({properties:p,geometry:g},i)=>{
    const j=i%5,k=Math.floor(i/5),r=g.coordinates[0];
    return g.type!=='Polygon'||r.length!==5||r[0].join()!==r[4].join()||p.POLY_ID!==i+1||p.ROW!==k+1||p.COL!==j+1||
      Math.abs(r[0][0]-(b[0]+j*(b[2]-b[0])/5))>1e-9||Math.abs(r[0][1]-(b[3]-k*(b[3]-b[1])/10))>1e-9;
  }))throw Error('Grid mismatch '+JSON.stringify([b,cells[0]]));
  await page('close');
  await call('geoda_points_from_table',{epoch,name:'Checked226',x:'Longitude',y:'Latitude',saveAs:'geojson'});
  await page('Checked226');await page('close');
  await call('geoda_create_grid',{epoch,name:'Cells226',rows:10,columns:5,saveAs:'shp',createProject:true});
  await page('Cells226');
  await exportPair(wait,'Cells226.zip','PK');
  await page('close');
  const same=await state();
  if(same.epoch!==epoch||same.layers.length!==start.layers.length||same.revision!==start.revision)throw Error('Changed source');
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));

  const next=(await state()).epoch;
  const info=await call('geoda_project_info',{epoch:next});
  if(info.layer!=='Cells226'||info.layerCount!==1||info.records!==50)throw Error(JSON.stringify(info));
  const rows=await call('geoda_table_read',{epoch:next,fields:['POLY_ID','ROW','COL'],limit:100});
  if(rows.rows.some((r,i)=>r.values.join()!==[i+1,Math.floor(i/5)+1,i%5+1].join()))throw Error('Saved grid');
  return {points,grid,count:features.length,cells:cells.length,layer:info.layer};
}
module.exports={shapeFiles};
