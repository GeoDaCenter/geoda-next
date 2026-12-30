// I §3.5. Exercise the visible variable lists and the file dialog. Old
// single-select shortcuts are exercised independently by visits 17 and 32.
async function driveAggregation(step,spatial=false){
  const q=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s));
  const tick=()=>new Promise(r=>setTimeout(r,20));
  const fields=['2000_POP','2010_POP','TOT_POP'];
  async function wait(test){
    for(let i=0;i<700;i++){
      if(test())return;
      if(q('.tool-error')||q('#sql-status[role=alert]'))throw Error(q('.tool-error,#sql-status').textContent);
      await tick();
    }
    throw Error(step+' '+test+' '+q('#tools-ready')?.innerText.slice(-310));
  }
  async function click(s){await wait(()=>q(s)?.matches(':enabled')||q(s)?.tagName==='SUMMARY');
    q(s).scrollIntoView({block:'nearest'});q(s).click();await tick();}
  async function set(s,value){
    await wait(()=>q(s)?.matches(':enabled'));
    const el=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
    await tick();
    if(q(s)?.value!==value)throw Error('Failed setting '+s+' to '+value);
  }
  const picked=()=>Array.from(q('#agg-included').options,o=>o.value);
  if(step==='fields'){
    await wait(()=>q('#tools-ready')?.dataset.ready==='true');
    await set(spatial?'#spatial-group':'#aggregate-group','districtno');
    await set('#join-aggregate','sum');
    const run=spatial?'#tools-preview':'#aggregate-run';
    if(!q(run).disabled||q('#agg-available option[value="districtno"]'))throw Error('Empty variables or repeated key');
    const available=q('#agg-available').length;
    await click('#agg-all');
    if(picked().length!==available)throw Error('Include all failed');
    await click('#agg-none');
    if(picked().length)throw Error('Exclude all failed');
    async function double(field){
      q('#agg-available option[value="'+field+'"]').dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));
      await tick();
    }
    await double(fields[0]);
    await set('#agg-available',fields[1]);
    await click('#agg-add');
    await set('#agg-included',fields[1]);
    await click('#agg-remove');
    await double(fields[1]);
    await double(fields[2]);
    if(picked().join()!==fields.join()||q(run).disabled)throw Error('Selected variables '+picked());
    if(spatial)await set('#spatial-name','Chicago_district_2020');
    return {available,fields:picked(),methods:Array.from(q('#join-aggregate').options,o=>o.textContent)};
  }
  if(step==='save'){
    const clickLink=HTMLAnchorElement.prototype.click;
    const create=URL.createObjectURL;
    const blobs=new Map();
    let file;
    try{
      if(!window.geoTable?.saveExport){
        URL.createObjectURL=blob=>{const url=create.call(URL,blob);blobs.set(url,blob);return url;};
        HTMLAnchorElement.prototype.click=function(){
          file=blobs.get(this.href);
          if(!file||this.download!=='Chicago_district_2020.'+(spatial?'zip':'csv'))throw Error('Unexpected download');
        };
      }
      await click('#aggregate-file');
      if(!spatial)await set('#export-name','Chicago_district_2020');
      await click('#export-save');
      const status='#export-result';
      await wait(()=>q(status)?.textContent.includes('9 rows'));
      const saved=q(status).textContent;
      await click('#export-cancel');
      if(file)return new Uint8Array(await file.arrayBuffer());
      if(!saved.startsWith('Saved '))throw Error('Save did not finish');
    }finally{URL.createObjectURL=create;HTMLAnchorElement.prototype.click=clickLink;}
    return;
  }
  if(step==='pick'){
    const rows=()=>all(spatial?'tbody[data-preview] tr':'tbody[data-sql] tr');
    await click(spatial?'#tools-preview':'#aggregate-run');
    await wait(()=>rows().length===9&&rows()[0].closest('table').ariaBusy==='false');
    const values=rows().map(row=>{
      const cells=Array.from(row.cells,c=>Number(c.textContent));
      return spatial?[cells[0],...cells.slice(2)]:cells.slice(0,5);
    });
    const target=spatial?1:0;
    rows()[target].click();
    await wait(()=>rows()[target].ariaSelected==='true'&&rows().filter(r=>r.ariaSelected==='true').length===1);
    return values;
  }
  if(step==='close'){
    await click('#sql-close');
    await wait(()=>q('tbody[data-epoch]')&&!q('.sql-workspace'));
    return;
  }
  if(step==='apply'){
    await click('#tools-apply');
    const names=['districtno','AGG_COUNT',...fields];
    const field=name=>q('button[data-column="'+name+'"]')?.closest('th').dataset.fieldIndex;
    const rows=()=>all('tbody[data-epoch] tr');
    await wait(()=>!q('.sql-workspace')&&names.every(field)&&rows().length===9&&
      rows()[0].closest('table').ariaBusy==='false'&&rows().some(r=>r.ariaSelected==='true'));
    return {data:rows().map(r=>names.map(f=>Number(r.querySelector('td[data-cell-index="'+field(f)+'"]').title))),
      picked:rows().filter(r=>r.ariaSelected==='true').map(r=>r.dataset.key)};
  }
  throw Error(step);
}

async function visitAggregateAndDissolve(h){
  await h.load('ChicagoCCA',77);
  const results={};
  for(const name of ['aggregate','dissolve']){
    const spatial=name==='dissolve';
    await h[name]();
    const input=await h.table(driveAggregation,'fields',spatial);
    await h.capture(spatial?'dissolvevars':'aggvars');
    const file=await h.file(spatial?'zip':'csv',()=>h.table(driveAggregation,'save',spatial));
    const values=await h.table(driveAggregation,'pick',spatial);
    const keys=await h.selected(spatial?5:12);
    results[name]={input,file,values,keys};
    if(!spatial)await h.table(driveAggregation,'close');
  }
  const applied=await h.table(driveAggregation,'apply');
  const selected=await h.selected(1);
  await h.capture('districts');
  return {passed:true,...results,applied,selected};
}
module.exports={visitAggregateAndDissolve};
