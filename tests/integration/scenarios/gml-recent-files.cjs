const {inspect}=require('../inspect-gml.cjs');
async function driveGmlImport(step,arg){
  const q=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s));
  const body=()=>q('tbody[data-epoch]'),tick=()=>new Promise(r=>setTimeout(r,25));
  async function wait(ok){
    for(let i=0;i<800;i++){
      if(q('[role=alert]')?.innerText)throw Error(step+' '+q('[role=alert]').innerText);
      if(ok())return;
      await tick();
    }
    throw Error(step+' '+ok+' '+document.body.innerText.slice(-260));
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
    await set('#input-file82',arg.gml?'gml':'json');
    if(window.geo?.drop)q('#connect-file').click();
    else{
      const dataTransfer=new DataTransfer();
      const bytes=arg.gml?arg.text:await (await fetch('/'+arg.name)).arrayBuffer();
      dataTransfer.items.add(new File([bytes],arg.name));
      q('#connect-source').dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer}));
    }
    if(!window.geo?.drop)return wait(()=>!q('#connect-source'));
    return;
  }
  if(step==='rows'){
    await wait(()=>body()?.rows.length===77&&body().dataset.epoch!==arg.epoch&&body().closest('table').ariaBusy==='false');
    const fields=['area_num_1','community','shape_area','shape_len','districtno','district'].map(name=>
      q('button[data-column="'+name+'"]').closest('th').dataset.fieldIndex);
    const rows=Array.from(body().rows,row=>[row.dataset.key,...fields.map((index,j)=>{
      const value=row.querySelector('td[data-cell-index="'+index+'"]').title;
      return [1,5].includes(j)?value:Number(value);
    })]);
    body().rows[arg.slot].click();
    await wait(()=>body().rows[arg.slot].ariaSelected==='true');
    return {rows,epoch:body().dataset.epoch};
  }
  if(step==='saveAs'){
    await click('[data-menu=File]');
    return click('[data-command=table-export]');
  }
  if(step==='configure'){
    await set('#export-format','gml');
    await set('#export-name','Chicago_community_areas');
    await set('#export-gml','3.2');
    return {version:q('#export-gml').value,epsg:q('#export-epsg').value};
  }
  if(step==='save'){
    const create=URL.createObjectURL,trigger=HTMLAnchorElement.prototype.click,blobs=new Map();
    let file;
    try{
      if(!window.geoTable?.saveExport){
        URL.createObjectURL=blob=>{const url=create.call(URL,blob);blobs.set(url,blob);return url;};
        HTMLAnchorElement.prototype.click=function(){
          if(this.download!=='Chicago_community_areas.gml')throw Error('Wrong export '+this.download);
          file=blobs.get(this.href);
        };
      }
      await click('#export-save');
      await wait(()=>q('#export-result')?.textContent.includes('Chicago_community_areas.gml'));
      await click('#export-close');
      await wait(()=>!q('#export-dialog')&&body());
      if(file)return file.text();
    }finally{URL.createObjectURL=create;HTMLAnchorElement.prototype.click=trigger;}
    return;
  }
  const list=()=>all('#recent-files [data-recent]').map(b=>[b.dataset.recent,+b.dataset.rows,+b.dataset.epsg]);
  if(step==='list'){
    await click('[data-source=Recent]');
    await wait(()=>q('#recent-files[aria-busy=false]'));
    return list();
  }
  if(step==='reopen'){
    q('[data-recent="'+arg+'"]').click();
    if(!window.geo?.drop)return wait(()=>!q('#connect-source'));
    return;
  }
  if(step==='clear'){
    await click('[data-forget="'+arg+'"]');
    await wait(()=>list().length===1);
    const kept=list();
    await click('#recent-clear');await wait(()=>q('#recent-empty'));
    const cleared=list();
    q('button[aria-label=Close]').click();
    return {kept,cleared};
  }
}
async function visitGmlRecentFiles(h){
  const geo='Chicago101.geojson',gml='Chicago_community_areas.gml';
  const result={passed:true,loads:[],lists:[]};
  let epoch;
  async function loaded(slot){
    const report=await h.table(driveGmlImport,'rows',{epoch,slot});
    epoch=report.epoch;
    result.loads.push({rows:report.rows,selection:await h.selected(1)});
  }
  await h.file('geo',()=>h.connect(driveGmlImport,'open',{name:geo}));
  await loaded(0);
  if(h.saveAs)await h.saveAs();else await h.toolbar(driveGmlImport,'saveAs');
  result.format=await h.table(driveGmlImport,'configure');
  await h.capture('gml3');
  const text=await h.file('save',()=>h.table(driveGmlImport,'save'));
  result.printed=inspect(text);
  await h.file('gml',()=>h.connect(driveGmlImport,'open',{name:gml,gml:true,text:h.saveAs?null:text}));
  await loaded(1);
  for(const [name,slot] of [[geo,2],[gml,3]]){
    result.lists.push(await h.connect(driveGmlImport,'list'));
    if(name===geo)await h.capture('recent','connect');
    await h.connect(driveGmlImport,'reopen',name);
    await loaded(slot);
  }
  result.lists.push(await h.connect(driveGmlImport,'list'));
  result.clear=await h.connect(driveGmlImport,'clear',geo);
  result.retained=await h.selected(1);
  return result;
}
module.exports={visitGmlRecentFiles};
