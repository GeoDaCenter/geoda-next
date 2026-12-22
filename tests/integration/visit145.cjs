// Drive the same menu commands and inspect actual controls in both hosts.
async function exercise(step){
  const q=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s));
  const wait=async f=>{
    for(let i=0;i<350;i++){if(f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error(step+' '+f+' '+(q('[role=alert]')?.textContent||document.body.innerText.slice(-300)));
  };
  const click=async s=>{await wait(()=>q(s)?.matches(':enabled'));q(s).click()};
  const change=async(s,v)=>{
    await wait(()=>q(s)?.matches(':enabled'));
    const el=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
    await new Promise(requestAnimationFrame);
    await wait(()=>q(s)?.value===v);
  };
  if(step==='missing'){
    await wait(()=>q('.missing-weights[open]'));
    await click('.missing-weights button');
    return;
  }
  if(step.startsWith('rate-')){
    const id=step.slice(5),root='[data-study="'+id+'"] ';
    await wait(()=>q(root+'.rate-variables select'));
    if(id==='risk'?!!q(root+'[data-rate-theme]'):q(root+'[data-rate-theme]')?.value!=='geoquantile')
      throw Error('Wrong theme control for '+id);
    if(id.startsWith('spatial')&&q(root+'[data-rate-weights]')?.value!=='OaxacaQueen')throw Error('Weights missing');
    await change(root+'[data-variable="0"]','DIS20');
    await change(root+'[data-variable="1"]','PTOT20');
    await click(root+'button[type=submit]');
    await wait(()=>q(root+'[data-rate-map]'));
    return;
  }
  if(step==='joinRows'){
    await wait(()=>q('#join61-count')?.checked);
    await click('#tools-preview');
    await wait(()=>q('#tools-apply:enabled')&&q('#join61-review'));
    const {used,pairs}=q('#join61-review').dataset;
    if(+used!==7||+pairs!==7)throw Error('Spatial join '+used+'/'+pairs);
    await click('#tools-close');
    return +used;
  }
  if(step==='groups'){
    await wait(()=>all('#spatial-group option').some(o=>o.value==='ROW'));
    await change('#spatial-group','ROW');
    await change('#join-aggregate','count');
    await click('#tools-preview');
    await wait(()=>q('#tools-apply:enabled')&&all('tbody[data-preview] tr').length===2);
    const rows=all('tbody[data-preview] tr').map(tr=>[...tr.cells].map(c=>c.textContent));
    await click('#tools-close');
    return rows;
  }
  if(step==='load'){
    await wait(()=>q('#weights22-load:enabled')&&q('#weights22-active')?.value==='CellQueen');
    const input=q('.wm22 input[type=file]'),files=new DataTransfer();
    const text=['0 4 Grid POLY_ID','1 1','2','2 2','1 3','3 2','2 4','4 1','3',''].join('\n');
    files.items.add(new File([text],'Chain.gal'));
    input.files=files.files;
    input.dispatchEvent(new Event('change',{bubbles:true}));
    const links=()=>+q('[data-property=Links]')?.textContent;
    await wait(()=>q('#weights22-active').value==='Chain'&&links()===6);
    await change('#weights22-active','CellQueen');
    await wait(()=>links()===12);
    await click('#weights22-map');
    const list=q('#weights22-active');
    Array.from(list.options).find(o=>o.value==='Chain').selected=true;
    list.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>q('#ops39-intersection:enabled'));
    await change('#ops39-name','Common');
    await click('#ops39-intersection');
    await wait(()=>q('#weights22-active').value==='Common'&&links()===6);
    return links();
  }
  if(step==='legend'){
    await wait(()=>q('.stat-legend [data-bin="0"]'));
    q('.stat-legend [data-bin="0"]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await change('#legend-precision','2');
    await change('#legend-fill','#a03075');
    await click('#legend-apply');
    await wait(()=>q('[data-class="0"]')?.getAttribute('fill')==='#a03075');
    return q('.stat-legend [data-bin="0"] span').textContent;
  }
  if(step==='points'){
    await wait(()=>q('#shape-dialog[open]'));
    if(q('#shape-x').value!=='X'||q('#shape-y').value!=='Y'||q('#shape-x').size<2)throw Error('Coordinate lists');
    await click('#shape-cancel');
  }
  if(step==='grid'){
    await wait(()=>q('#shape-dialog[open]'));
    if(q('#shape-source').value!=='manual'||q('#shape-rows').value!=='2'||q('#shape-columns').value!=='2'||!q('#shape-create').disabled)
      throw Error('Grid defaults');
    await click('[name=shape-source][value=layer]');
    await change('#shape-source','0');
    await wait(()=>q('#shape-count')?.innerText.includes('4 cells'));
    await click('#shape-cancel');
  }
  if(step==='join'){
    await wait(()=>q('#join-source')&&q('.tool-workspace')?.textContent.includes('Please load another layer'));
    if(q('#join-source').value)throw Error('Unexpected self join');
    await click('#tools-close');
  }
  if(step==='dissolve'){
    await wait(()=>q('#spatial-group')?.options.length>2);
    await change('#spatial-group','Region');
    await click('#tools-close');
  }
  if(step==='create'){
    await wait(()=>q('#weights22-new:enabled'));
    if(q('#weights22-id')||!q('#weights22-remove:disabled'))throw Error('Empty manager');
    await click('#weights22-new');
    await wait(()=>q('#weights22-create:disabled'));
    await change('#weights22-id','ID');
    await change('#weights22-name','Queen145');
    await click('#weights22-create');
    await wait(()=>q('[data-property=Links]')&&q('#weights22-active').value==='Queen145');
    await click('#weights22-graph');
    await click('#weights22-remove');
    await click('[aria-label="Remove weights"] button');
    await wait(()=>!q('#confirm-remove-weights'));
    return Number(q('[data-property=Links]').textContent.replaceAll(',',''));
  }
  if(step==='remove'){
    await click('#weights22-remove');
    await click('#confirm-remove-weights');
    await wait(()=>q('#weights22-active:disabled')&&!q('#weights22-id'));
  }
  if(step==='map'){
    await change('#map145-variable','ppov_20');
    await click('.map-fields [type=submit]');
    await wait(()=>q('.stat-legend')&&all('[data-panel] [data-slot]').length===570);
    const counts=()=>all('.stat-legend [data-bin]').map(b=>+b.dataset.count);
    const initial=counts();
    if(initial.length!==4||initial[3]!==142)throw Error('Oaxaca quartiles '+initial);
    q('svg[data-panel]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:130,clientY:85}));
    await wait(()=>q('[data-change=map-geoequal-3]'));
    const item=q('[data-change=map-geoequal-3]');
    for(const d of all('.lisa-actions details'))if(d.contains(item))d.open=true;
    if(!item.getClientRects().length)throw Error('Hidden menu');
    item.click();
    await wait(()=>counts().length===3);
    return {initial,changed:counts()};
  }
  if(step==='rate'){
    await wait(()=>q('.rate-variables select')&&q('[data-rate-theme]'));
    if(q('[data-rate-theme]').value!=='geoquantile'||!all('.rate-setup input').some(el=>el.value==='4'))throw Error('Rate defaults');
    await click('.rate-setup button[type=submit]');
    await wait(()=>q('[data-rate-map]'));
  }
}

async function sample(toolbar,call,name){
  const ready=async f=>{
    for(let i=0;i<400;i++){
      if(await toolbar(f))return;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error('Toolbar not ready '+f);
  };
  await ready(()=>!!document.querySelector('[data-tool=OPEN]:enabled'));
  const {epoch}=await call('geoda_open_sample',{name});
  await ready(()=>!!document.querySelector('[data-tool=TABLE]:enabled'));
  return epoch;
}

async function legend({toolbar,menu,call,drive}){
  const start=await sample(toolbar,call,'SevenPoints');
  await menu('Tools','table-points');
  await drive('table',exercise,'points');
  const {epoch,rows}=await call('geoda_points_from_table',{epoch:start,name:'Coordinates',x:'X',y:'Y'});
  if(rows!==7||epoch===start)throw Error('Points '+rows);
  const {view}=await call('geoda_view_open',{epoch,kind:'mapView',fields:['X'],style:'geojenks',k:3});
  if(view.summary.maps[0].breaks.length!==2)throw Error('Natural breaks');
  const label=await drive('study',exercise,'legend');
  if(!label.match(/\.\d\d/))throw Error('Precision '+label);
  const other=await call('geoda_view_open',{epoch,kind:'mapView',fields:['Y'],style:'themeless'});
  if(other.view.summary.maps[0].counts.join()!=='7')throw Error('Themeless map');
  const state=await call('geoda_workspace_state',{});
  const first=state.windows.find(w=>w.id===view.id);
  if(first.options.appearance?.precision!==2||first.options.colors?.[0]!=='#a03075')throw Error('Legend not recorded '+JSON.stringify(first.options));
  const saved=await call('geoda_view_save_categories',{id:view.id,epoch,field:'X_CLASS'});
  const table=await call('geoda_table_read',{epoch:saved.epoch,fields:['X_CLASS'],limit:7});
  if(saved.rows!==7||table.rows.map(r=>r.values[0]).join()!=='1,1,1,2,2,3,3')throw Error('Saved categories');
  return {label,rows,counts:first.summary.maps[0].counts,classes:table.rows.map(r=>r.values)};
}

async function visit({call,menu,drive,toolbar}){
  const epoch=await sample(toolbar,call,'Oaxaca');
  const state=()=>call('geoda_workspace_state',{});
  for(const [id,step] of [['table-grid','grid'],['table-join','join'],['table-spatial','dissolve']]){
    await menu('Tools',id);await drive('table',exercise,step);
  }
  await menu('Tools','weights22');
  const links=await drive('study',exercise,'create');
  const info=await call('geoda_weights',{epoch,action:'inspect',limit:1});
  if(!links||info.entry.summary.links!==links||info.entry.id!=='ID')throw Error('Weight matrix mismatch');
  await drive('study',exercise,'remove');
  if((await state()).activeWeights)throw Error('Remove failed');
  await menu('Map','map-geoquantile-4');
  const counts=await drive('study',exercise,'map');
  const maps=(await state()).windows.filter(w=>w.kind==='mapView');
  if(maps.length!==1||maps[0].options?.k!==3)throw Error('Wrong map state '+JSON.stringify(maps).slice(0,450));
  await menu('Map','map-rate');
  await drive('study',exercise,'rate');
  const grid=await call('geoda_create_grid',{epoch,name:'Oaxaca grid'});
  if(grid.rows!==4||grid.epoch===epoch)throw Error('Grid '+JSON.stringify(grid));
  return {counts,links,cells:grid.rows,layer:grid.layer};
}
async function spatial({toolbar,menu,call,drive}){
  const start=await sample(toolbar,call,'SevenPoints');
  const {epoch}=await call('geoda_create_grid',{epoch:start,name:'Grid',bounds:[-1,-1,12,12],epsg:4326});
  await menu('Tools','table-join');
  const used=await drive('table',exercise,'joinRows');
  await menu('Tools','table-spatial');
  const groups=await drive('table',exercise,'groups');
  const matrix=await call('geoda_weights',{epoch,action:'create',kind:'queen',idField:'POLY_ID',name:'CellQueen'});
  await menu('Tools','weights22');
  const common=await drive('study',exercise,'load');
  const info=await call('geoda_weights',{epoch,action:'inspect',limit:4});
  if(info.entry.name!=='Common'||info.rows.map(r=>r.neighbors).join()!=='1,2,2,1')throw Error('Intersection '+JSON.stringify(info));
  return {used,groups,common,active:matrix.active};
}
async function rates({toolbar,menu,call,drive}){
  const epoch=await sample(toolbar,call,'Oaxaca');
  await menu('Map','map-spatialeb');
  await drive('study',exercise,'missing');
  const results={};
  for(const kind of ['risk','eb','spatialrate','spatialeb']){
    if(kind==='spatialrate')await call('geoda_weights',{epoch,action:'create',kind:'queen',name:'OaxacaQueen'});
    await menu('Map','map-'+kind);
    await drive('study',exercise,'rate-'+kind);
    let view;
    for(let i=0;i<80&&!view;i++){
      view=(await call('geoda_workspace_state',{})).windows.find(w=>w.kind===kind&&w.ready);
      if(!view)await new Promise(r=>setTimeout(r,25));
    }
    if(!view||view.fields.join()!=='DIS20,PTOT20')throw Error('Missing '+kind);
    const counts=view.summary.legend.map(c=>c.count);
    if(counts.reduce((a,b)=>a+b,0)!==570||counts.length!==(kind==='risk'?6:4))throw Error(kind+' '+counts);
    const {rows}=await call('geoda_analysis_rows',{epoch,id:view.id,limit:3});
    if(rows.some(r=>!Number.isFinite(r.value)))throw Error('Invalid rates');
    results[kind]={counts,first:rows.map(r=>+r.value.toPrecision(10))};
  }
  return results;
}
module.exports={visit,legend,spatial,rates,sample};
