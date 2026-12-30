async function joinFolder({call,toolbar,menu,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const open=params=>call('geoda_spatial_join',{epoch,...params});
  const preset={source:'kml',layer:'Schools'};
  for(const bad of [{},{layer:'Schools'},{...preset,apply:true},{...preset,table:'overlay'}]){
    let rejected=false;
    try{await open(bad)}catch{rejected=true}
    if(!rejected)throw Error('Unexpected join '+JSON.stringify(bad));
  }
  const ready=await open(preset);
  if(!ready.awaitingInput||ready.layer!==preset.layer)throw Error(JSON.stringify(ready));
  const ui=await drive('table',async points=>{
    const q=s=>document.querySelector(s);
    const wait=async f=>{
      for(let i=0;i<500;i++){
        if(f())return;
        if(q('.tool-error'))throw Error(q('.tool-error').innerText);
        await new Promise(r=>setTimeout(r,25));
      }
      throw Error(String(f)+' '+q('#tools-ready')?.innerText);
    };
    const click=async s=>{await wait(()=>q(s)?.matches(':enabled'));q(s).click();await new Promise(requestAnimationFrame)};
    const pick=async(s,v)=>{
      const el=q(s);el.value=v;el.dispatchEvent(new Event('change',{bubbles:true}));await new Promise(requestAnimationFrame);
    };
    await wait(()=>q('#tools-ready[data-tool=join][data-ready=true]'));
    if(!q('#tools-preview:disabled'))throw Error('Missing layer');
    if(q('#data-files').accept!=='.kml')throw Error('Expected KML');
    const upload=new DataTransfer();
    upload.items.add(new File([points],'Folders374.kml'));
    q('#data-files').files=upload.files;
    q('#data-files').dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>q('#database45-import:enabled'));
    const sel=q('#database45-layer');
    if(sel.value!=='Schools'||Array.from(sel.options,o=>o.value).join()!=='Districts,Schools')throw Error(sel.outerHTML);
    await click('#database45-import');
    await wait(()=>q('#join-source')?.value==='overlay'&&q('#join61-count:checked'));
    if(!q('#join-source').innerText.includes('Schools')||q('#join-predicate').value!=='contains')throw Error('Join source');
    await click('#join61-mixed');
    await pick('#join61-variable','count');
    await click('#join61-add');
    await click('#tools-preview');
    await wait(()=>q('#join61-review')&&q('#tools-apply:enabled'));
    return {caption:q('#data-open').innerText,used:q('#join61-review').dataset.used};
  },require('./folder-kml.cjs').xml);
  if(ui.used!=='3'||ui.caption!==(menu?'打开 KML…':'Open KML…'))throw Error(JSON.stringify(ui));
  if(capture)await capture('table');
  const tables=await call('geoda_table_merge',{epoch});
  const overlay=tables.tables.find(t=>t.name==='overlay');
  if(!overlay?.spatial||overlay.rows!==3||!overlay.columns.includes('count'))throw Error(JSON.stringify(overlay));
  const counts=await open({table:'overlay'});
  if(counts.used!==3||counts.unused||counts.total!==77)throw Error(JSON.stringify(counts));
  const saved=await open({table:'overlay',mode:'mixed',fields:['count'],operations:['sum'],targets:['Schools'],apply:true});
  const {rows}=await call('geoda_table_read',{epoch:saved.epoch,fields:['Schools'],limit:100});
  const values=rows.map(r=>r.values[0]).filter(Boolean);
  if(rows.length!==77||values.reduce((n,v)=>n+v,0)!==24)throw Error(JSON.stringify(values));
  return {ui,rows:rows.length,values,matched:counts.used};
}
module.exports={joinFolder};
