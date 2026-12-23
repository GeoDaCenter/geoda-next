async function mergeFile({name,encoded}){
  const q=s=>document.querySelector(s);
  const wait=async f=>{
    for(let i=0;i<500;i++){
      if(q('.tool-error'))throw Error(q('.tool-error').innerText);
      if(f())return;
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error(String(f)+' '+q('#merge-stack')?.disabled+' '+q('#merge-exclude')?.length+' '+q('#tools-ready')?.innerText.slice(0,320));
  };
  await wait(()=>q('#tools-ready[data-tool=merge][data-ready=true]')&&q('#data-files'));
  const input=q('#data-files');
  if(input.accept!=='.sqlite')throw Error(input.accept);
  const transfer=new DataTransfer();
  const data=encoded?Uint8Array.from(atob(encoded),ch=>ch.charCodeAt(0)):await (await fetch('/'+name)).blob();
  transfer.items.add(new File([data],name));
  input.files=transfer.files;
  input.dispatchEvent(new Event('change',{bubbles:true}));
  await wait(()=>q('#database45-import:enabled'));
  q('#database45-import').click();
  await wait(()=>q('#merge-stack:enabled')&&q('#merge-exclude')?.length===4);
  q('#merge-stack').click();
  await wait(()=>q('#merge-order:checked')&&q('#stack45-overwrite:checked'));
  q('#merge-all').click();
  await wait(()=>q('#tools-preview:enabled'));
  q('#tools-preview').click();
  await wait(()=>q('#stack45-summary[data-appended="3"]')&&q('#stack-save:enabled'));
  if(q('#tools-apply')||q('[data-preview]').children.length!==5)throw Error('Table must be saved separately');
  const caption=q('#stack-save').innerText;
  q('#stack-save').click();
  await wait(()=>q('#export-save:enabled'));
  if(q('#export-format').value!=='csv'||q('#export-crs'))throw Error('Table export');
  return caption;
}
async function attributeStack({call,toolbar,source=toolbar,table=toolbar,drive,fixture,mergeDatabase,capture,exportFormat}){
  const wait=async(f,label)=>{
    for(let i=0;i<350;i++){if(await f())return;await new Promise(r=>setTimeout(r,50))}
    throw Error('Stack '+label+' '+await toolbar(()=>document.querySelector('[role=alert]')?.textContent));
  };
  const ready=()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled'));
  const opened=()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled'));

  if(capture)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  await wait(ready,'open');
  const layer='Annual';
  await call('geoda_connect_source',{source:'file',format:'gpkg',layer});
  await wait(()=>source(()=>document.querySelector('#input-file82')?.value==='gpkg'),'format');
  if(fixture){
    fixture('Mixed433.gpkg');
    await source(()=>document.querySelector('#connect-file').click());
  }else await toolbar(async()=>{
    const file='Mixed433.gpkg';
    const list=new DataTransfer();
    list.items.add(new File([await (await fetch('/'+file)).blob()],file));
    const input=document.querySelector('.bar input[type=file]');
    input.addEventListener('click',e=>e.preventDefault(),{once:true});
    document.querySelector('#connect-file').click();
    input.files=list.files;
    input.dispatchEvent(new Event('change',{bubbles:true}));
  });
  await wait(()=>source(()=>{
    const issue=document.querySelector('#connect-source [role=alert]');
    if(issue)throw Error(issue.textContent);
    return !!document.querySelector('#database45-layer');
  }),'list');
  await source(()=>document.querySelector('#connect-open').click());
  await wait(opened,'table');
  const state=()=>call('geoda_workspace_state',{});
  const {epoch}=await state();
  const merge=o=>call('geoda_table_merge',{epoch,...o});
  await merge({source:'sqlite',layer:'Annual totals'});
  const name='Records375.sqlite';
  const caption=await drive('table',mergeFile,{name,encoded:mergeDatabase?.(name)});
  if(capture)await capture('table');
  const read=async file=>{
    const bytes=await exportFormat(file+'.csv',wait);
    return new TextDecoder().decode(Uint8Array.from(atob(bytes),c=>c.charCodeAt(0))).trim().split(/\r?\n/);
  };
  const all=await read('Stacked');
  const expected=['geoda_id,code,title,n,average','row:2,008,East,20,','row:3,009,市中心,15,-0.7',',007,West,30,2.5',',008,East,20,',',009,市中心,15,-0.7'];
  if(all.join('|')!==expected.join('|'))throw Error(JSON.stringify(all));
  await table(()=>document.querySelector('#export-close').click());
  await wait(()=>table(()=>!!document.querySelector('#stack-save:enabled')),'Preview');
  const spec={table:'overlay',mode:'key',currentKey:'code',importKey:'code',
    fields:['code','title','n','average'],stackName:'Joined435',overwrite:true};
  for(const bad of [{apply:true},{saveAs:'geojson'},{saveAs:'gpkg',epsg:3857}]){
    let rejected=false;
    try{await merge({...spec,...bad})}catch{rejected=true}
    if(!rejected)throw Error('Spatial action accepted');
  }
  const p=await merge(spec);
  if(!p.tableOnly||p.total!==3||p.matched!==2||p.appended!==1||p.sample[2].keys.length||
    p.sample[2].values.join()!=='007,West,30,2.5'||p.sample[0].values[3]!==null)throw Error(JSON.stringify(p));
  const plan=await merge({...spec,saveAs:'csv'});
  if(plan.total!==3||!plan.awaitingInput)throw Error('Plan');
  await wait(()=>table(()=>!!document.querySelector('#export-save:enabled')),'Keyed save');
  const keyed=await read('Joined435');
  if(keyed.join('|')!==expected.slice(0,4).join('|'))throw Error(JSON.stringify(keyed));
  const original=await call('geoda_table_read',{epoch,fields:['code'],limit:5});
  if(original.rows.map(r=>r.values[0]).join()!=='008,009')throw Error('Original changed');
  return {caption,all,keyed};
}
module.exports={attributeStack};
