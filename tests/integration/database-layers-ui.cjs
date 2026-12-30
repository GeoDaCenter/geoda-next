async function driveDatabaseLayers(step,base64){
  const q=s=>document.querySelector(s);
  const all=s=>Array.from(document.querySelectorAll(s));
  const tick=()=>new Promise(r=>setTimeout(r,30));
  async function wait(test){
    for(let i=0;i<900;i++){
      const error=q('[role=alert],.tool-error')?.innerText;
      if(error)throw Error(step+' '+error);
      if(test())return;
      await tick();
    }
    throw Error(step+' '+test+' / '+document.body.innerText.slice(0,450));
  }
  async function click(s){
    await wait(()=>q(s)&&!q(s).disabled);
    q(s).scrollIntoView({block:'nearest'});
    q(s).click();await tick();
  }
  async function upload(s){
    await wait(()=>q(s));
    const file=base64?Uint8Array.from(atob(base64),x=>x.charCodeAt(0)):await (await fetch('/Chicago45.gpkg')).blob();
    const t=new DataTransfer();
    t.items.add(new File([file],'Chicago45.gpkg'));
    q(s).files=t.files;
    q(s).dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>q('#database45-layer')?.options.length===3);
  }
  const metadata=()=>{
    const {size,crs}=q('#database45-info').dataset;
    return [q('#database45-layer').value,+size,crs];
  };
  if(step==='connect'){
    await click('[data-source=Database]');
    await upload('#database45-file');
    return metadata();
  }
  if(step==='open'){
    if(window.geo?.action){q('#connect-open').click();return}
    await click('#connect-open');
    await wait(()=>!q('#connect-source')&&q('#layer-active')?.title.includes('33 observations'));
    return;
  }
  if(step==='before'||step==='after'){
    const key=step==='before'?'row:1':'feature:1';
    const row=()=>q('tbody tr[data-key="'+key+'"]');
    await wait(()=>row()&&q('[data-column=TOT_POP]')&&row().closest('table').ariaBusy==='false');
    if(step==='after')await wait(()=>row()?.ariaSelected==='true');
    const columns=all('[data-column]').map(h=>h.dataset.column);
    return +row().cells[1+columns.indexOf('TOT_POP')].title;
  }
  if(step==='merge'){
    await click('[data-menu=Table]');await click('[data-command=table-merge]');
    return;
  }
  if(step==='stack'){
    await wait(()=>q('#tools-ready[data-tool=merge][data-ready=true]'));
    await upload('#data-files');
    const el=q('#database45-layer');
    el.value='Other areas';
    el.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>q('#database45-info')?.dataset.size==='44');
    const layer=metadata();
    await click('#database45-import');
    await wait(()=>q('#merge-source')?.value==='overlay');
    await click('#merge-stack');
    if(!q('#stack45-overwrite').checked)throw Error('Stack must reuse field names by default');
    await click('#merge-all');
    for(const key of ['#merge-current','#merge-import']){
      const el=q(key);el.value='area_num_1';
      el.dispatchEvent(new Event('change',{bubbles:true}));await tick();
    }
    await click('#tools-preview');
    await wait(()=>q('#stack45-summary')&&q('#tools-apply:enabled'));
    const rows=all('tbody[data-preview] tr');
    const data=rows.map(tr=>Array.from(tr.cells).slice(3).map(c=>c.innerText));
    const fields=all('[data-merge-field]').map(el=>el.value);
    const linked=rows.filter(tr=>tr.getAttribute('aria-disabled')==='false').length;
    rows[0].click();await wait(()=>rows[0].ariaSelected==='true');
    rows[33].click();await tick();
    if(rows[0].ariaSelected!=='true')throw Error('New features selected unrelated source rows');
    const summary=q('#stack45-summary').dataset;
    return {layer,fields,linked,rows:data,appended:+summary.appended,matched:+summary.matched};
  }
  if(step==='apply'){
    await click('#tools-apply');await wait(()=>!q('#tools-ready'));
    return;
  }
  if(step==='layers'){
    await wait(()=>q('#layer-active')?.options.length===2&&q('#layer-active').title.includes('77 observations'));
    return q('#layer-active').options.length;
  }
  throw Error(step);
}

async function visitDatabaseLayerDialog(h){
  await h.load('ChicagoCCA',77);
  const layer=await h.connect(driveDatabaseLayers,'connect',h.pkg);
  await h.capture('database','connect');
  await h.connect(driveDatabaseLayers,'open');
  await h.imported?.(33);
  const before=await h.table(driveDatabaseLayers,'before');
  await h.merge();
  const stack=await h.table(driveDatabaseLayers,'stack',h.pkg);
  const source=await h.selected(1);
  await h.capture('stack');
  await h.table(driveDatabaseLayers,'apply');
  const count=await h.toolbar(driveDatabaseLayers,'layers');
  const after=await h.table(driveDatabaseLayers,'after');
  const selected=await h.selected(1);
  await h.capture('stacked');
  return {passed:true,layer,before,stack,source,count,after,selected};
}
module.exports={visitDatabaseLayerDialog,driveDatabaseLayers};
