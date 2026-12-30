async function mergeFile({name,encoded,open}){
  const q=s=>document.querySelector(s);
  const wait=async f=>{
    for(let i=0;i<500;i++){
      if(q('.tool-error'))throw Error(q('.tool-error').innerText);
      if(f())return;
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error(String(f)+' '+q('#tools-ready')?.innerText.slice(0,320));
  };
  await wait(()=>q('#tools-ready[data-tool=merge][data-ready=true]')&&q('#data-files'));
  const input=q('#data-files');
  if(input.accept!=='.gpkg')throw Error(input.accept);
  const transfer=new DataTransfer();
  const data=encoded?Uint8Array.from(atob(encoded),ch=>ch.charCodeAt(0)):await (await fetch('/'+name)).blob();
  transfer.items.add(new File([data],name));
  input.files=transfer.files;
  input.dispatchEvent(new Event('change',{bubbles:true}));
  await wait(()=>q('#database45-import:enabled'));
  const sel=q('#database45-layer'),names=Array.from(sel.options,o=>o.value).join();
  if(names!=='towns,Annual'||sel.value!=='Annual'||sel.size!==6||q('#database45-info').dataset.size!=='2')
    throw Error(sel.outerHTML);
  if(open&&(sel.clientHeight<116||sel.scrollHeight>sel.clientHeight+1||sel.clientWidth<170))
    throw Error('Clipped layer list '+[sel.clientHeight,sel.scrollHeight,sel.clientWidth]);
  if(!open){
    q('#database45-cancel').click();
    await wait(()=>!q('#database45-layer'));
    if(q('#merge-source').value)throw Error('Imported on cancel');
  }
  return {names,label:q('#data-open').innerText};
}
async function mergeFields(){
  const q=s=>document.querySelector(s);
  const wait=async f=>{
    for(let i=0;i<500;i++){
      if(q('.tool-error'))throw Error(q('.tool-error').innerText);
      if(f())return;
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error(String(f)+' '+q('#tools-ready')?.innerText.slice(0,320));
  };
  q('#database45-layer').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
  await wait(()=>q('#merge-source')?.value==='overlay'&&q('#merge-exclude')?.length===5);
  if(!q('#merge-source').innerText.includes('Annual')||q('#merge-import').value!=='geoda_id'||!q('#merge-stack:disabled'))throw Error('Field list');
  const key=q('#merge-import');
  key.value='code';key.dispatchEvent(new Event('change',{bubbles:true}));
  const el=q('#merge-current');
  el.value='community';el.dispatchEvent(new Event('change',{bubbles:true}));
  await wait(()=>el.value==='community');
  q('#merge-all').click();
  await wait(()=>q('#tools-preview:enabled'));
  q('#tools-preview').click();
  await wait(()=>q('[data-merge-summary]')&&q('#tools-apply:enabled'));
  return q('[data-merge-summary]').innerText;
}
async function mergePackage({call,toolbar,menu,drive,capture,mergeDatabase}){
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const merge=params=>call('geoda_table_merge',{epoch,...params});
  const keys=(await call('geoda_table_read',{epoch,fields:['community'],limit:3})).rows;
  for(const [i,row] of keys.entries()){
    await call('geoda_table_cell',{epoch,field:'community',key:row.key,input:'00'+(7+i)});
    epoch=(await call('geoda_workspace_state',{})).epoch;
  }
  const layer='Annual';
  for(const bad of [{layer},{source:'gpkg',layer,apply:true}]){
    let rejected=false;
    try{await merge(bad)}catch{rejected=true}
    if(!rejected)throw Error('Unsafe preset');
  }
  const opened=await merge({source:'gpkg',layer});
  if(!opened.awaitingInput||opened.layer!==layer)throw Error('Preset');
  const log=[];
  for(const open of [false,true]){
    const name='Mixed433.gpkg';
    log.push(await drive('table',mergeFile,{open,name,encoded:mergeDatabase?.(name)}));
  }
  if(capture)await capture('table');
  const summary=await drive('table',mergeFields,'fields');
  const overlay=(await merge({})).tables.find(t=>t.name==='overlay');
  if(!overlay||overlay.spatial||overlay.rows!==2||overlay.columns.join()!=='geoda_id,code,title,n,average')throw Error(JSON.stringify(overlay));
  const plan={table:'overlay',mode:'key',currentKey:'community',importKey:'code',fields:overlay.columns.slice(1)};
  const pre=await merge(plan);
  if(pre.matched!==2||pre.unmatched!==75||pre.unused)throw Error(JSON.stringify(pre));
  const saved=await merge({...plan,apply:true});
  const rows=(await call('geoda_table_read',{epoch:saved.epoch,fields:plan.fields,limit:100})).rows;
  const expect=[[null,null,null,null],['008','East',20,null],['009','市中心',15,-0.7]];
  if(rows.length!==77||rows.some((r,i)=>i>=3?r.values.some(v=>v!=null):r.key!==keys[i].key||JSON.stringify(r.values)!==JSON.stringify(expect[i])))throw Error(JSON.stringify(rows.slice(0,4)));
  return {log,summary,matched:pre.matched,unmatched:pre.unmatched};
}
module.exports={mergePackage};
