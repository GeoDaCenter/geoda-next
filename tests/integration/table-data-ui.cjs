// Vol I §§2.2, 3.2 and 3.6. Portable DOM steps, including the desktop's
// isolated toolbar + table and the browser's real File/Blob interfaces.
async function driveTableData(step,text){
  const q=s=>document.querySelector(s);
  const all=s=>Array.from(document.querySelectorAll(s));
  async function wait(test){
    for(let i=0;i<1200;i++){
      const problem=q('[role=alert]')?.innerText;
      if(problem)throw Error(step+' '+problem);
      if(test())return;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error(step+' waiting for '+test+' / '+document.body.innerText.slice(0,360));
  }
  async function click(sel){
    await wait(()=>q(sel)&&!q(sel).disabled);
    q(sel).click();
  }
  function set(sel,value){
    const el=q(sel);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
  }
  if(step==='connect'||step==='overlay'){
    await wait(()=>q('#connect-source[open]'));
    all('.co-tabs button').find(b=>b.textContent==='File').click();
    await wait(()=>q('#connect-file'));
    if(window.geo?.action){q('#connect-file').click();return}
    else{
      const res=text?null:await fetch('/ChicagoCCA.geojson');
      if(res&&!res.ok)throw Error('ChicagoCCA.geojson '+res.status);
      const dataTransfer=new DataTransfer();
      dataTransfer.items.add(text?new File([text],'Chicago32.gml'):new File([await res.blob()],'ChicagoCCA.geojson'));
      const dialog=q('#connect-source');
      for(const name of ['dragover','drop'])
        dialog.dispatchEvent(new DragEvent(name,{dataTransfer,bubbles:true,cancelable:true}));
    }
    if(text)return;
    await wait(()=>!q('#connect-source')&&q('#layer-active')?.title.includes('ChicagoCCA')&&
      q('#layer-active').title.includes('77 observations'));
    return;
  }
  if(step==='menu'){
    await click('[data-menu="File"]');
    await click('[data-command="table-export"]');
    return;
  }
  if(step==='configure'){
    await wait(()=>q('#export-format option[value=gml]'));
    set('#export-name','Chicago32');
    set('#export-format','gml');
    await wait(()=>q('#export-proj4'));
    set('#export-proj4','+proj=utm +zone=16 +ellps=WGS84 +datum=WGS84 +units=m +no_defs');
    await wait(()=>q('#export-epsg').value==='32616'&&q('#export-save:enabled'));
    return;
  }
  if(step==='save'){
    const create=URL.createObjectURL,trigger=HTMLAnchorElement.prototype.click;
    const blobs=new Map();
    let file;
    try{
      if(!window.geoTable?.saveExport){
        URL.createObjectURL=blob=>{
          const url=create.call(URL,blob);
          blobs.set(url,blob);
          return url;
        };
        HTMLAnchorElement.prototype.click=function(){
          if(this.download!=='Chicago32.gml')throw Error('Wrong download name '+this.download);
          file=blobs.get(this.href);
        };
      }
      await click('#export-save');
      await wait(()=>q('#export-result')?.textContent.includes('Chicago32.gml'));
      await click('#export-close');
      await wait(()=>!q('#export-dialog'));
      if(file)return file.text();
    }finally{
      URL.createObjectURL=create;
      HTMLAnchorElement.prototype.click=trigger;
    }
    return;
  }
  if(step==='add'){
    await click('#layer-add');return;
  }
  if(step==='arrange'){
    await wait(()=>all('.layer-stack [data-layer]').length===2);
    const [top,bottom]=all('.layer-stack [data-layer]');
    if(top.dataset.name!=='Carjackings'||bottom.dataset.name!=='Chicago32')throw Error('Unexpected add order');
    const dataTransfer=new DataTransfer();
    for(const [el,name] of [[top,'dragstart'],[bottom,'dragover'],[bottom,'drop']])
      el.dispatchEvent(new DragEvent(name,{dataTransfer,bubbles:true,cancelable:true}));
    return;
  }
  if(step==='added'){
    await wait(()=>q('#layer-active option[value="1"]')?.textContent.includes('Chicago32'));
    q('#layer-active').value='1';
    q('#layer-active').dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>q('#layer-active')?.options.length===2&&q('#layer-active').title.includes('77 observations'));
    return;
  }
  if(step==='select'){
    const row='tbody tr[data-key="35"]';
    await wait(()=>q(row)&&q('[data-column=TOT_POP]')&&q(row).closest('table').ariaBusy==='false');
    const pop=q(row).cells[1+all('[data-column]').findIndex(c=>c.dataset.column==='TOT_POP')];
    if(Number(pop.title)!==21325)throw Error('Douglas population '+pop.title);
    await click(row+' th');
    await wait(()=>q(row).ariaSelected==='true');
    return Number(pop.title);
  }
  if(step==='reorder'){
    await click('#layer-settings');
    await wait(()=>all('.layer-stack [data-layer]').length===2);
    const stack=()=>all('.layer-stack [data-layer]');
    const [top,bottom]=stack(),before=stack().map(el=>el.dataset.name+(el.dataset.current==='true'?' (current)':''));
    if(top.dataset.current!=='true'||!before[1].includes('Carjackings'))throw Error('Unexpected map layers '+before);
    const dataTransfer=new DataTransfer();
    for(const [el,name] of [[top,'dragstart'],[bottom,'dragover'],[bottom,'drop'],[top,'dragend']])
      el.dispatchEvent(new DragEvent(name,{dataTransfer,bubbles:true,cancelable:true}));
    await wait(()=>!q('#layer-settings-dialog')&&q('#layer-active').value==='0');
    q('#layer-active').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await wait(()=>stack().length===2);
    const after=stack().map(el=>el.dataset.name+(el.dataset.current==='true'?' (current)':''));
    if(after[0]!==before[1]||after[1]!==before[0]||stack()[1].dataset.current!=='true')
      throw Error('Reorder failed '+after);
    await click('#layer-settings-close');
    return {before,after};
  }
  throw Error(step);
}

async function visitTableData(h){
  const choose=(step,run)=>h.withFileChooser?h.withFileChooser(step,run):run();
  await choose('connect',()=>h.connect(driveTableData,'connect'));
  await h.imported?.(77);
  if(h.saveTableAs)await h.saveTableAs();
  else await h.toolbar(driveTableData,'menu');
  await h.table(driveTableData,'configure');
  await h.capture('gml-save-as');
  const text=await choose('save',()=>h.table(driveTableData,'save'));
  const n=text.match(/<gml:featureMember>/g)?.length;
  if(n!==77||text.match(/srsName="EPSG:32616"/g)?.length!==78||!text.includes('fid="geoda.3335"'))
    throw Error('Unexpected UTM 16N file ('+n+')');
  await h.load('Carjackings',1412);
  await h.toolbar(driveTableData,'add');
  await choose('add',()=>h.source?h.source(driveTableData,'overlay'):h.connect(driveTableData,'overlay',text));
  await (h.layerSettings||h.toolbar)(driveTableData,'arrange');
  await h.toolbar(driveTableData,'added');
  const population=await h.table(driveTableData,'select');
  const keys=await h.selected(1);
  const order=await h.toolbar(driveTableData,'reorder');
  const relinked=await h.selected(1);
  if(keys[0]!=='35'||relinked[0]!=='35')throw Error('Selection changed on layer reorder '+keys+'/'+relinked);
  return {passed:true,format:'GML',epsg:32616,rows:n,population,keys,...order};
}
module.exports={visitTableData};
