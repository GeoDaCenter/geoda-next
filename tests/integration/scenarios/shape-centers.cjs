async function driveShapeCenters(step,arg){
  const q=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s));
  const tick=()=>new Promise(r=>setTimeout(r,24));
  async function wait(ok){
    for(let i=0;i<720;i++){
      if(q('[role=alert]')?.innerText)throw Error(step+' '+q('[role=alert]').innerText);
      if(ok())return;
      await tick();
    }
    throw Error(step+' '+ok+' '+document.body.innerText.slice(-310));
  }
  async function click(sel){await wait(()=>q(sel)?.matches(':enabled'));q(sel).click();await tick();}
  async function set(sel,value){
    await wait(()=>q(sel)?.matches(':enabled'));
    const el=q(sel);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));await tick();
  }
  const body=()=>q('tbody[data-epoch]');
  if(step==='epoch'){
    await wait(()=>body()?.dataset.epoch);
    return body().dataset.epoch;
  }
  if(step==='table'){
    const field=name=>q('button[data-column="'+name+'"]')?.closest('th').dataset.fieldIndex;
    const names=arg.fields||[];
    await wait(()=>body()?.rows.length&&body().dataset.epoch!==arg.previous&&
      body().closest('table').ariaBusy==='false'&&names.every(field));
    if(names.includes('DUP_IDS')){
      body().dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:36,clientY:50}));
      await click('#selection-menu-top');
      await wait(()=>body().rows[0].ariaSelected==='true'&&
        all('tbody[data-epoch] tr[aria-selected=true]').length===32);
    }
    const rows=Array.from(body().rows);
    const read=(r,k)=>r.querySelector('td[data-cell-index="'+field(k)+'"]').title;
    return {selection:rows.filter(row=>row.ariaSelected==='true').map(row=>row.dataset.key),
      values:names.length?(names.includes('DUP_IDS')?rows.slice(0,32):rows).map(r=>
        [r.dataset.key,...names.map(k=>Number(read(r,k)))]):[]};
  }
  if(step==='open'){
    await wait(()=>q('#geometry-save:enabled')&&q('.shape-map circle'));
    await set('#geometry-crs','3435');
    await wait(()=>q('#geometry-save:enabled')&&q('.geometry-view footer')?.textContent.includes('ftUS'));
    if(arg==='duplicates'){
      await click('#geometry-duplicates');
      await wait(()=>q('.geometry-view').dataset.count==='32');
      return q('#geometry-duplicate').value;
    }
    const map='.geometry-view[data-study=mapView] ';
    await click(map+'[data-map-basemap]');
    await set('#base36-source','atlas');
    await click('#base36-apply');
    await wait(()=>q(map+'[data-local-base]'));
    await set(map+'[data-stat-field="0"]','TOT_POP');
    await set(map+'[aria-label="Map type"]','geoquantile');
    await click(map+'[data-edit-palette] button');
    await click(map+'[data-ramp="ember"]');
    await wait(()=>q(map+'path[data-class="0"]')?.getAttribute('fill')==='#fff3d3');
    if(!q(map+'[data-local-base]')||q('#geometry-crs').value!=='3435')throw Error('Lost basemap or working projection');
    const slot={mean:0,centroid:1,layer:2,thiessen:3}[arg];
    const item=q('.shape-map circle[data-slot="'+slot+'"]');
    item.scrollIntoView({block:'center'});
    const r=item.getBoundingClientRect();
    for(const type of ['pointerdown','pointerup'])item.dispatchEvent(new PointerEvent(type,{
      pointerId:93,button:0,bubbles:true,clientX:r.left+r.width/2,clientY:r.top+r.height/2}));
    await wait(()=>item.dataset.selected==='true');
    await set('#geometry-layer',arg);
    return {epsg:+q('#geometry-crs').value,key:item.dataset.id,points:all('.shape-map circle[data-slot]').length,
      polygons:all('.shape-map path[data-slot]').length};
  }
  if(step==='file'){
    const create=URL.createObjectURL,trigger=HTMLAnchorElement.prototype.click;
    const blobs=new Map();
    let file;
    try{
      if(!window.study?.saveShape){
        URL.createObjectURL=blob=>{const url=create.call(URL,blob);blobs.set(url,blob);return url;};
        HTMLAnchorElement.prototype.click=function(){
          if(this.download!==arg+'.zip')throw Error('Wrong export name '+this.download);
          file=blobs.get(this.href);
        };
      }
      await click('#geometry-file');
      await wait(()=>q('#geometry-saved')?.textContent.includes(arg+'.zip'));
      if(file)return new Uint8Array(await file.arrayBuffer());
    }finally{URL.createObjectURL=create;HTMLAnchorElement.prototype.click=trigger;}
    return;
  }
  if(step==='apply'){
    if(arg==='mean'||arg==='centroid'){
      await set('#geometry-action','fields');
      await set('#geometry-x',arg==='mean'?'COORD_XM':'COORD_XC');
      await set('#geometry-y',arg==='mean'?'COORD_YM':'COORD_YC');
    }
    q('#geometry-save').click();
  }
}
const {readShapeZip}=require('../../../apps/shared/archive.ts');
const {parseCRS}=require('../../../apps/shared/export-crs.ts');
async function checkSavedShape(file){
  const {shp,dbf,fields,prj}=await readShapeZip(file);
  const view=new DataView(shp.buffer,shp.byteOffset,shp.byteLength);
  const attrs=new DataView(dbf.buffer,dbf.byteOffset,dbf.byteLength);
  const type=view.getInt32(32,true);
  const n=attrs.getUint32(4,true);
  const result={epsg:parseCRS(new TextDecoder().decode(prj)),type,n,fields:Object.keys(fields).length};
  if(type===1)result.points=Array.from({length:n},(_,i)=>[view.getFloat64(112+28*i,true),view.getFloat64(120+28*i,true)]);
  return result;
}
async function visitShapeCenters(h){
  await h.load('ChicagoCCA',77);
  const result={passed:true};
  for(const [name,cmd,fields] of [
    ['mean','centers-meanSave',['COORD_XM','COORD_YM']],
    ['centroid','centers-centroidSave',['COORD_XM','COORD_YM','COORD_XC','COORD_YC']],
    ['layer','centers-meanSave'],
    ['thiessen','thiessen-save'],
    ['duplicates','thiessen-duplicates',['DUP_IDS']]
  ]){
    if(name==='duplicates')await h.load('Carjackings',1412);
    const previous=await h.table(driveShapeCenters,'epoch');
    await h.open('map-'+cmd,'Map');
    const view=await h.study(driveShapeCenters,'open',name);
    const selected=await h.selected(name==='duplicates'?32:1);
    const item={view,selected};
    if(name!=='layer'&&name!=='duplicates'){
      const save=()=>h.study(driveShapeCenters,'file',name);
      item.file=await checkSavedShape(h.file?await h.file(name,save):await save());
      await h.capture(name+'save');
    }
    if(name==='thiessen')await h.close();
    else{
      if(name==='duplicates')await h.capture('dupids');
      await h.study(driveShapeCenters,'apply',name);
      item.table=await h.table(driveShapeCenters,'table',{previous,fields});
      item.retained=await h.selected(selected.length);
    }
    result[name]=item;
  }
  return result;
}
module.exports={visitShapeCenters};
