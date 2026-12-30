// Re-use an actual point file as the CRS source, export 77 polygons in
// US survey feet, then open the freshly exported ZIP in the same host.
async function driveCoordinateSystems(step,payload) {
  const q=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s));
  const tick=()=>new Promise(r=>setTimeout(r,25));
  async function wait(ok){
    for(let i=0;i<800;i++){
      if(q('[role=alert]')?.innerText)throw Error(q('[role=alert]').innerText);
      if(ok())return;
      await tick();
    }
    throw Error(step+' '+ok+' '+document.body.innerText.slice(-360));
  }
  async function click(sel){await wait(()=>q(sel)?.matches(':enabled'));q(sel).click();await tick();}
  async function set(sel,value){
    await wait(()=>q(sel)?.matches(':enabled'));
    const el=q(sel);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
    await tick();
  }
  if(step==='saveas'){
    await click('[data-menu=File]');
    await click('[data-command=table-export]');
    return;
  }
  if(step==='copy'){
    const bytes=payload?Uint8Array.from(atob(payload),c=>c.charCodeAt(0)):await (await fetch('/Cars89.zip')).arrayBuffer();
    await set('#export-format','shp');
    await set('#export-name','community_areas_proj');
    await wait(()=>q('#export-crs')?.value==='4326');
    const dataTransfer=new DataTransfer();
    dataTransfer.items.add(new File([bytes],'Cars89.zip'));
    q('#export-drop').dispatchEvent(new DragEvent('drop',{dataTransfer,bubbles:true,cancelable:true}));
    await wait(()=>q('#export-result')?.textContent==='Copied EPSG:3435'&&q('#export-save:enabled'));
    return {code:q('#export-epsg').value,crs:q('#export-crs').value,definition:q('#export-proj4').value};
  }
  if(step==='save'){
    const create=URL.createObjectURL,trigger=HTMLAnchorElement.prototype.click;
    const blobs=new Map();
    let file;
    try{
      if(!window.geoTable?.saveExport){
        URL.createObjectURL=blob=>{const url=create.call(URL,blob);blobs.set(url,blob);return url;};
        HTMLAnchorElement.prototype.click=function(){
          if(this.download!=='community_areas_proj.zip')throw Error('Wrong export name '+this.download);
          file=blobs.get(this.href);
        };
      }
      await click('#export-save');
      await wait(()=>q('#export-result')?.textContent.includes('community_areas_proj.zip'));
      await click('#export-close');
      await wait(()=>!q('#export-dialog')&&q('tbody[data-epoch]'));
      return {epoch:q('tbody[data-epoch]').dataset.epoch,...(file&&{file:new Uint8Array(await file.arrayBuffer())})};
    }finally{URL.createObjectURL=create;HTMLAnchorElement.prototype.click=trigger;}
  }
  if(step==='open'){
    await click('[data-source=File]');
    await set('#input-file82','shp');
    if(window.geo?.action)q('#connect-file').click();
    else{
      const dataTransfer=new DataTransfer();
      dataTransfer.items.add(new File([payload],'community_areas_proj.zip'));
      for(const name of ['dragover','drop'])
        q('#connect-source').dispatchEvent(new DragEvent(name,{dataTransfer,bubbles:true,cancelable:true}));
    }
    return;
  }
  if(step==='active'){
    await wait(()=>!q('#connect-source')&&q('#layer-active')?.title.includes('community_areas_proj')&&
      q('#layer-active')?.options[0]?.textContent.includes('EPSG:3435'));
    return q('#layer-active').options[0].textContent;
  }
  if(step==='verify'){
    const body=()=>q('tbody[data-epoch]');
    await wait(()=>body()?.rows.length===77&&body().dataset.epoch!==payload&&body().closest('table').ariaBusy==='false');
    const fields=['area_num_1','community','districtno','2000_POP','2010_POP','TOT_POP'].map(name=>
      q('button[data-column="'+name+'"]').closest('th').dataset.fieldIndex);
    const rows=Array.from(body().rows,row=>[row.dataset.key,
      ...fields.map(k=>row.querySelector('td[data-cell-index="'+k+'"]').title)]);
    body().rows[0].click();
    await wait(()=>body().rows[0]?.ariaSelected==='true');
    return rows;
  }
}
const {readShapeZip}=require('../../../apps/shared/archive.ts');
const {parseCRS}=require('../../../apps/shared/export-crs.ts');
async function visitCoordinateSystems(h){
  await h.load('ChicagoCCA',77);
  if(h.saveAs)await h.saveAs();else await h.toolbar(driveCoordinateSystems,'saveas');
  const copy=await h.table(driveCoordinateSystems,'copy',h.point);
  await h.capture('copycrs');
  const save=()=>h.table(driveCoordinateSystems,'save');
  const {epoch,file}=h.dialog?await h.dialog('save',save):await save();
  const {shp,fields,prj}=await readShapeZip(file);
  const v=new DataView(shp.buffer,shp.byteOffset,shp.byteLength);
  const box=[36,44,52,60].map(p=>v.getFloat64(p,true));
  const format={epsg:parseCRS(new TextDecoder().decode(prj)),fields:Object.keys(fields).length,
    shape:v.getUint32(32,true),box};
  const open=()=>h.connect(driveCoordinateSystems,'open',h.dialog?null:file);
  if(h.dialog)await h.dialog('open',open);else await open();
  const active=await h.toolbar(driveCoordinateSystems,'active');
  const rows=await h.table(driveCoordinateSystems,'verify',epoch);
  const selected=await h.selected(1);
  await h.capture('projected');
  return {passed:true,copy,format,active,rows,selected};
}
module.exports={visitCoordinateSystems};
