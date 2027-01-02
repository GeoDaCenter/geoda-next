// One exercise at a time. Close the previous study before opening another.
// This file runs in both hosts and uses real DOM controls and pointer events.
async function driveGeometry(step,arg){
  const q=s=>document.querySelector(s);
  const all=s=>Array.from(document.querySelectorAll(s));
  const wait=async test=>{
    for(let i=0;i<800;i++){
      const e=q('[role=alert]')?.textContent;
      if(e)throw Error(step+' '+e);
      if(test())return;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error(step+' timed out '+test.toString()+' '+document.body.innerText.slice(0,220));
  };
  const change=(selector,value)=>{
    const el=q(selector);el.value=value;
    el.dispatchEvent(new Event('change',{bubbles:true}));
  };
  async function pick(sel,slot){
    const item=q(sel+'[data-slot="'+slot+'"]');
    item.scrollIntoView({block:'center'});
    const r=item.getBoundingClientRect();
    if(!r.width||!r.height)throw Error('Invisible '+sel);
    for(const type of ['pointerdown','pointerup'])
      item.dispatchEvent(new PointerEvent(type,{pointerId:18,button:0,bubbles:true,
        clientX:r.left+r.width/2,clientY:r.top+r.height/2}));
    if(item.closest('[data-embedding-plot]')){
      await wait(()=>all(sel+'[opacity="1"]').length===1 &&
        q(sel+'[opacity="1"]').dataset.slot===String(slot));
    }else await wait(()=>item.dataset.selected==='true'||item.getAttribute('fill')==='#ff6313');
  }
  if(step==='table'){
    const body=()=>q('tbody[data-epoch]');
    await wait(()=>body()&&body().closest('table').ariaBusy==='false'&&body().dataset.epoch!==arg.previous&&
      (!arg.fields||arg.fields.every(f=>q('[data-column="'+f+'"]')))&&body().rows.length>0);
    const selected=Array.from(body().rows).filter(r=>r.ariaSelected==='true');
    return {epoch:body().dataset.epoch,keys:selected.map(r=>r.dataset.key),
      values:(arg.fields||[]).map(f=>Number(selected[0].cells[1+all('[data-column]').findIndex(el=>el.dataset.column===f)].title))};
  }
  if(step==='mds'){
    await wait(()=>q('[data-study-example]'),'textbook fields');
    q('[data-study-example]').click();
    await wait(()=>q('[data-variable]'),'selected fields');
    await wait(()=>q('[data-mds-method]'));
    if(q('[data-mds-method]').value!=='classic')throw Error('Default method');
    const fields=all('[data-variable]').sort((a,b)=>a.dataset.variable-b.dataset.variable).map(el=>el.value);
    if(fields.length!==10)throw Error('Variable count');
    q('.atool form button[type=submit]').click();
    await wait(()=>q('[data-mds-close]'),'coordinate prompt');
    q('[data-mds-close]').click();
    await wait(()=>q('[data-mds-save]')&&all('[data-scatter] circle').length===261);
    const pair=q('[data-scatter] [data-slot="0"]').dataset.coordinate.split(',').map(Number);
    await pick('[data-scatter] circle',0);
    return {fields,pair};
  }
  if(step==='apply'){
    if(arg==='mds'){
      q('[data-mds-save]').click();
      await wait(()=>all('[data-mds-field]').length===2);
      q('[data-mds-apply]').click();
    } else q('#geometry-save').click();
    return;
  }
  const sel='.shape-map circle';
  await wait(()=>all(sel).length===77&&q('#geometry-save:enabled'));
  const epsg=+q('#geometry-crs').value;
  if(epsg!==32616)throw Error('Unexpected CRS '+epsg);
  const first=q(sel).dataset.id;
  const report={epsg,first,count:all(sel).length};
  if(step==='tree'){
    change('#geometry-width','3.5');
    await wait(()=>all('.shape-map line[stroke-width="3.5"]').length===76);
    report.edges=all('.shape-map line').length;
    report.field=q('#geometry-id').value;
    if(!report.field)throw Error('Missing GWT ID');
  } else if(step==='thiessen'){
    report.cells=all('.shape-map path[data-slot]').length;
    if(report.cells!==77)throw Error('Thiessen count');
  } else if(step==='centroid'||step==='mean'){
    if(q('#geometry-method').value!==step||q('#geometry-action').value!==(step==='mean'?'layer':'fields'))
      throw Error('Wrong action '+step);
  }
  await pick(sel,arg);
  report.key=q(sel+'[data-selected=true]').dataset.id;
  return report;
}
async function visitGeometryAndOrdination(host){
  const r={};
  await host.load('Carjackings',1412);
  r.variables=await host.variables();
  await host.load('ChicagoCCA',77);
  for(const [step,menu,slot] of [
      ['centroid','centers-centroidFields',0],['mean','centers-meanSave',1],
      ['tree','tree-display',2],['thiessen','thiessen-save',3]
  ]){
    await host.open(menu);
    r[step]=await host.drive(step,slot);
    const keys=await host.selected(1);
    if(keys[0]!==r[step].key)throw Error(step+' wrong linked keys '+keys);
    await host.capture(step);
    const {epoch}=await host.table({});
    if(step==='tree') await host.close();
    else{
      await host.drive('apply',step);
      const after=await host.table({previous:epoch,fields:step==='centroid'?['COORD_X','COORD_Y']:[]});
      if(after.keys.join()!==keys.join())throw Error('Selection lost '+step);
      if(step==='centroid') r[step].values=after.values;
    }
  }
  r.exported=await host.exportSelected();
  if(r.exported.length!==1||String(r.exported[0])!==r.thiessen.key)throw Error('Wrong export '+r.exported);
  await host.load('ItalyBanks',261);
  await host.open('mds');
  r.mds=await host.drive('mds');
  r.mds.keys=await host.selected(1);
  await host.capture('mds');
  const {epoch}=await host.table({});
  await host.drive('apply','mds');
  const after=await host.table({previous:epoch,fields:['V1','V2']});
  if(r.mds.keys[0]!=='1'||after.keys.join()!=='1'||!after.values.every((x,i)=>Math.abs(x-r.mds.pair[i])<1e-10))
    throw Error('Saved dimensions mismatch '+JSON.stringify([r.mds,after]));
  r.mds.saved=after.values;
  return r;
}
module.exports={driveGeometry,visitGeometryAndOrdination};
