async function driveShapefileImport(action,base,epoch){
  const q=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s));
  const area=base==='Chicago82',body=()=>q('tbody[data-epoch]');
  async function wait(ok){
    for(let i=0;i<620;i++){
      if(q('[role=alert]')?.textContent)throw Error(q('[role=alert]').innerText);
      if(ok())return;
      await new Promise(done=>setTimeout(done,25));
    }
    throw Error(action+' '+base+' '+document.body.innerText.slice(0,240));
  }
  if(action==='epoch'){
    await wait(()=>body()?.dataset.epoch);
    return body().dataset.epoch;
  }
  if(action==='row'){
    await wait(()=>body()?.rows.length&&body().dataset.epoch!==epoch&&body().closest('table').ariaBusy==='false');
    const cell=(row,name)=>{
      const field=q('button[data-column="'+name+'"]').closest('th').dataset.fieldIndex;
      return row.querySelector('td[data-cell-index="'+field+'"]').title;
    };
    const names=area?['area_num_1','community','TOT_POP','2000_POP','2010_POP']:['ID','Case _mber','IUCR','Beat','FBI Code'];
    const sample=[...body().rows].slice(0,5).map(row=>[row.dataset.key,...names.map(k=>cell(row,k))]);
    if(q('[data-column="geoda_id"]'))throw Error('Repeated internal key');
    body().rows[0].click();
    return sample;
  }
  if(action==='format'){
    await wait(()=>q('[data-source=File]'));
    q('[data-source=File]').click();
    await wait(()=>q('#input-file82'));
    const list=q('#input-file82');
    if(list.value!=='')throw Error('Chooser lost default filter');
    list.value='shp';list.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>q('[data-hint82]')?.innerText.includes('ZIP'));
    return [...list.options].map(o=>o.value);
  }
  if(window.geo?.action){
    q('#connect-file').click();return true;
  }else{
    const res=await fetch('/'+base+'.zip');
    if(!res.ok)throw Error('Missing '+base);
    const dataTransfer=new DataTransfer();
    dataTransfer.items.add(new File([await res.blob()],base+'.zip'));
    if(area){
      const el=q('input[type=file][accept*=".gdan"]');
      const click=el.click;
      let accept;
      el.click=()=>{accept=el.accept;el.files=dataTransfer.files;el.dispatchEvent(new Event('change',{bubbles:true}))};
      try{q('#connect-file').click()}finally{el.click=click}
      if(!['.shp','.zip','.dbf','.prj'].every(e=>accept?.split(',').includes(e)))throw Error('Shapefile filter '+accept);
    }else{
      for(const name of ['dragover','drop'])
        q('#connect-source').dispatchEvent(new DragEvent(name,{dataTransfer,bubbles:true,cancelable:true}));
    }
  }
  await wait(()=>!q('#connect-source')&&q('#layer-active')?.title.includes(base)&&
    q('#layer-active').title.includes((area?77:1412).toLocaleString()+' observations'));
  return true;
}
async function visitShapefileImport(h){
  const out={passed:true};
  await h.load('Guerry',85);
  for(const base of ['Chicago82','Cars82']){
    const epoch=await h.table(driveShapefileImport,'epoch',base);
    const types=await h.connect(driveShapefileImport,'format',base);
    if(base==='Chicago82')await h.capture('format','connect');
    const open=()=>h.connect(driveShapefileImport,'open',base);
    const opened=h.chooseShapefile?await h.chooseShapefile(base,open):await open();
    await h.imported?.(base==='Chicago82'?77:1412);
    const rows=await h.table(driveShapefileImport,'row',base,epoch);
    const keys=await h.selected(1);
    await h.capture(base==='Chicago82'?'communities':'points');
    out[base]={types,opened,rows,keys};
  }
  return out;
}
module.exports={visitShapefileImport};
