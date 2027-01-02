// One CSV opened in Table mode, saved once per source plane. Exercise the
// actual menus and validate source defaults before any manual corrections.
const {readShapeZip}=require('../../../apps/shared/archive.ts');
const {parseCRS}=require('../../../apps/shared/export-crs.ts');
const {makeCsvTable}=require('../shape-tools.cjs');
async function drivePointCoordinates(step,arg){
  const q=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s));
  const body=()=>q('tbody[data-epoch]'),tick=()=>new Promise(r=>setTimeout(r,25));
  async function wait(ok) {
    for(let i=0;i<700;i++){if(ok())return;await tick();}
    throw Error(step+' '+ok+' '+q('[role=alert]')?.innerText+' '+document.body.innerText.slice(-240));
  }
  async function click(s){await wait(()=>q(s)&&!q(s).disabled);q(s).click();await tick();}
  async function set(s,value){
    await wait(()=>q(s)?.matches(':enabled'));
    const el=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));await tick();
    if(q(s).value!==value)throw Error('Wrong '+s);
  }
  if(step==='open'){
    await click('[data-source=File]');
    if(window.geo?.drop)q('#connect-file').click();
    else{
      const dataTransfer=new DataTransfer();
      const file=await fetch('/Chicago97.csv');
      if(!file.ok)throw Error('Missing Chicago97.csv');
      dataTransfer.items.add(new File([await file.arrayBuffer()],'Chicago97.csv'));
      q('#connect-source').dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer}));
    }
    if(!window.geo?.drop)return wait(()=>q('#csv-import'));
    return;
  }
  if(step==='row'){
    await wait(()=>body()?.rows[0]?.dataset.key==='12243012'&&body().closest('table').ariaBusy==='false');
    body().rows[0].click();
    return wait(()=>body().rows[0].ariaSelected==='true');
  }
  if(step==='axes'){
    await wait(()=>q('#shape-dialog[open]'));
    let wrong=false;
    if(arg===3435){
      await set('#shape-x','X Coo_nate');await set('#shape-y','Y Coo_nate');
      wrong=!!q('#shape-create:disabled')&&q('#shape-dialog [role=alert]')?.textContent.includes('WGS 84');
      await set('#shape-epsg','3435');
    }
    await click('#point-preview');
    await wait(()=>q('#point-pattern'));
    const p=q('#point-pattern');
    p.scrollIntoView({block:'center'});
    return {axes:['x','y','epsg'].map(id=>q('#shape-'+id).value),wrong,bounds:JSON.parse(p.dataset.bounds),
      n:Number(p.dataset.count),unit:p.textContent.includes(arg===3435?'US survey feet':'degrees'),
      marks:(q('#point-pattern path').getAttribute('d').match(/M/g)||[]).length};
  }
  if(step==='create'){
    const epoch=body().dataset.epoch;
    await set('#shape-name',arg);
    await click('#shape-create');
    await wait(()=>!q('#shape-dialog')&&body()?.rows.length===100&&body().dataset.epoch!==epoch&&
      body().closest('table').ariaBusy==='false'&&body().rows[0].ariaSelected==='true');
    return body().rows[0].dataset.key;
  }
  if(step==='save'){
    await set('#export-format','shp');await set('#export-name',arg);
    const def=q('#export-proj4').value,epsg=+q('#export-epsg').value;
    if(epsg===4326)await set('#export-proj4','+proj=longlat +datum=WGS84 + no_defs.');
    const create=URL.createObjectURL,trigger=HTMLAnchorElement.prototype.click,blobs=new Map();
    let file;
    try {
      if(!window.geoTable?.saveExport){
        URL.createObjectURL=blob=>{const url=create.call(URL,blob);blobs.set(url,blob);return url;};
        HTMLAnchorElement.prototype.click=function(){
          if(this.download!==arg+'.zip')throw Error('Wrong export '+this.download);
          file=blobs.get(this.href);
        };
      }
      await click('#export-save');
      await wait(()=>q('#export-result')?.textContent.includes(arg+'.zip'));
      await click('#export-close');
      await wait(()=>!q('#export-dialog')&&body());
      return {def,epsg,...(file&&{file:new Uint8Array(await file.arrayBuffer())})};
    }finally{URL.createObjectURL=create;HTMLAnchorElement.prototype.click=trigger;}
  }
  if(step==='centers'){
    const marks=()=>all('.shape-map circle[data-slot]');
    // Measure the original plane independently of projected project backdrops.
    await wait(()=>marks().length===1412);
    if(q('[data-project-layers]')?.checked)await click('[data-project-layers]');
    await wait(()=>marks().length===1412&&marks()[0].dataset.selected==='true');
    const item=marks()[1];
    item.scrollIntoView({block:'center'});
    const r=item.getBoundingClientRect();
    for(const type of ['pointerdown','pointerup'])item.dispatchEvent(new PointerEvent(type,{
      pointerId:97,button:0,bubbles:true,clientX:r.left+r.width/2,clientY:r.top+r.height/2}));
    await wait(()=>item.dataset.selected==='true');
    const span=k=>{const v=marks().map(e=>+e.getAttribute(k));return Math.max(...v)-Math.min(...v);};
    return {epsg:+q('#geometry-crs').value,key:item.dataset.id,ratio:span('cx')/span('cy'),
      n:marks().length,unit:q('.geometry-view footer').textContent.includes(arg===3435?'ftUS':'°')};
  }
  if(step==='grid'){
    await wait(()=>q('#grid-epsg'));
    await click('[name=shape-source][value=layer]');
    await set('#shape-source','2');
    const result={epsg:+q('#grid-epsg').value,source:+q('#shape-source').value};
    await set('#shape-source','1');
    result.degrees=+q('#grid-epsg').value;
    await set('#shape-source','2');
    result.feet=+q('#grid-epsg').value;
    await click('#shape-cancel');
    return result;
  }
}
async function exported({def,epsg,file}){
  const {shp,dbf,prj,fields}=await readShapeZip(file);
  const v=new DataView(shp.buffer,shp.byteOffset,shp.byteLength);
  const count=new DataView(dbf.buffer,dbf.byteOffset,dbf.byteLength).getUint32(4,true);
  const code=parseCRS(new TextDecoder().decode(prj));
  return {def,epsg,code,count,kind:v.getInt32(32,true),fields:Object.values(fields),
    points:Array.from({length:count},(_,i)=>[112,120].map(j=>+v.getFloat64(28*i+j,true).toFixed(code===4326?9:6)))};
}
async function visitPointCoordinates(h){
  const result={passed:true};
  await h.file(null,()=>h.connect(drivePointCoordinates,'open'));
  result.defaults=await h.csvPreview(makeCsvTable);
  await h.table(drivePointCoordinates,'row');
  for(const [layer,epsg] of [['degrees',4326],['feet',3435]]){
    await h.command('table-points');
    const view=await h.table(drivePointCoordinates,'axes',epsg);
    await h.capture(layer);
    const first=await h.table(drivePointCoordinates,'create',layer);
    const retained=await h.selected(1);
    await h.command('table-export');
    const shape=await exported(await h.file(layer,()=>h.table(drivePointCoordinates,'save',layer)));
    await h.command('map-centers-mean');
    const centers=await h.study(drivePointCoordinates,'centers',epsg);
    const selected=await h.selected(1);
    if(epsg===3435)await h.capture('projectedcenters');
    await h.close();
    result[layer]={view,first,retained,shape,centers,selected};
    if(epsg===4326)await h.table(drivePointCoordinates,'row');
  }
  await h.command('table-grid');
  result.grid=await h.table(drivePointCoordinates,'grid');
  return result;
}
module.exports={visitPointCoordinates};
