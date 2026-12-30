// Open the first table from File and import the second through Table → Encode.
// Names, not row positions or numeric IDs, are the keys for this exercise.
async function driveTextEncoding(step,arg){
  const q=s=>document.querySelector(s),tick=()=>new Promise(r=>setTimeout(r,25));
  const body=()=>q('tbody[data-epoch]');
  async function wait(ok){
    for(let i=0;i<650;i++){if(ok())return;await tick();}
    throw Error(step+' '+ok+' '+q('[role=alert]')?.innerText+' '+document.body.innerText.slice(-170));
  }
  async function click(sel){await wait(()=>q(sel)&&!q(sel).disabled);q(sel).click();await tick();}
  async function set(sel,value){
    const el=q(sel);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event('change',{bubbles:true}));await tick();
    await wait(()=>q(sel)?.value===value);
  }
  if(step==='open'){
    await click('[data-source=File]');
    if(window.geo?.drop)q('#connect-file').click();
    else{
      const dataTransfer=new DataTransfer(),name='Ceara113.csv';
      dataTransfer.items.add(new File([await (await fetch('/'+name)).arrayBuffer()],name));
      q('#connect-source').dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer}));
    }
    if(!window.geo?.drop)return wait(()=>q('#csv-import'));
    return;
  }
  if(step==='menu'){
    const original=HTMLInputElement.prototype.click,name='Ceara113.tsv';
    const file=new File([await (await fetch('/'+name)).arrayBuffer()],name);
    let opened=false;
    try{
      HTMLInputElement.prototype.click=function(){
        if(this.type!=='file')return original.call(this);
        if(opened||this.accept!=='.csv,.tsv')throw Error('Unexpected picker');
        const list=new DataTransfer();
        list.items.add(file);
        this.files=list.files;
        opened=true;
        this.dispatchEvent(new Event('change',{bubbles:true}));
      };
      await click('[data-menu=Table]');
      await click('[data-command=table-encode]');
      await wait(()=>opened&&q('#csv-import'));
    }finally{HTMLInputElement.prototype.click=original;}
  }
  if(step==='preview'){
    await wait(()=>q('#csv-encoding'));
    const initial=q('#csv-encoding').value, count=q('#csv-encoding').options.length;
    if(arg==='tsv')await set('#csv-encoding','utf-8');
    const blocked=!!q('#csv-import:disabled')&&q('.csv-sheet [role=alert]')?.textContent;
    await set('#csv-encoding',arg==='csv'?'windows-1252':'utf-16le');
    await set('#csv-id','mun_name');
    await wait(()=>q('#csv-import:enabled'));
    const fields=Array.from(document.querySelectorAll('.csv-preview thead th'),el=>el.textContent);
    const preview=Array.from(document.querySelectorAll('.csv-preview tbody tr'),
      r=>Array.from(r.cells,c=>c.textContent));
    const id=q('[data-csv-type=mun_name]');
    return {initial,count,blocked,fields,preview,encoding:q('#csv-encoding').value,
      delimiter:q('#csv-delimiter').value,key:q('#csv-id').value,locked:id.disabled&&id.value==='string'};
  }
  if(step==='commit'){
    await wait(()=>q('#csv-import:enabled'));
    q('#csv-import').click();
    return;
  }
  if(step==='epoch'){
    await wait(()=>body()?.dataset.epoch);
    return body().dataset.epoch;
  }
  if(step==='read'){
    const ready=n=>body()?.rows.length===n&&body().closest('table').ariaBusy==='false';
    await wait(()=>ready(100)&&body().dataset.epoch!==arg&&body().rows[2].dataset.key==='Acaraú');
    const order=['code7','mun_name','micro_name','pop'].map(k=>
      q('button[data-column="'+k+'"]').closest('th').dataset.fieldIndex);
    const rows=()=>Array.from(body().rows,r=>[r.dataset.key,...order.map((i,j)=>{
      const val=r.querySelector('td[data-cell-index="'+i+'"]').title;
      return j===0||j===3?Number(val):val;
    })]);
    body().rows[2].click();await wait(()=>body().rows[2].ariaSelected==='true');
    const first=rows();
    await click('[aria-label="Next page"]');await wait(()=>ready(84));
    const all=first.concat(rows());
    await click('[aria-label="First page"]');await wait(()=>ready(100)&&body().rows[2].ariaSelected==='true');
    return all;
  }
  if(step==='switch'){
    await wait(()=>q('#layer-active')?.options.length===2&&q('#layer-active').value==='1');
    await set('#layer-active','0');
    return q('#layer-active').options.length;
  }
  if(step==='resume'){
    await wait(()=>body()?.dataset.epoch!==arg&&body()?.rows[2]?.ariaSelected==='true');
    return body().rows[2].dataset.key;
  }
}
async function visitTextEncoding(h){
  await h.load('ChicagoCCA',77);
  const result={passed:true};
  for(const ext of ['csv','tsv']){
    const before=await h.table(driveTextEncoding,'epoch');
    if(h.file)await h.file(ext,()=>h.connect(driveTextEncoding,'open'));
    else if(ext==='csv')await h.connect(driveTextEncoding,'open');
    else await h.toolbar(driveTextEncoding,'menu');
    const preview=await h.csvPreview(driveTextEncoding,'preview',ext);
    await h.capture(ext==='csv'?'windows':'unicode','csv');
    await h.csvPreview(driveTextEncoding,'commit');
    const rows=await h.table(driveTextEncoding,'read',before);
    const selected=await h.selected(1);
    result[ext]={preview,rows,selected};
  }
  const epoch=await h.table(driveTextEncoding,'epoch');
  result.layers=await h.toolbar(driveTextEncoding,'switch');
  result.resumed=await h.table(driveTextEncoding,'resume',epoch);
  result.retained=await h.selected(1);
  await h.capture('accented');
  return result;
}
module.exports={visitTextEncoding};
