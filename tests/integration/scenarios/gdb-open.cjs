// Run python3 tests/integration/filegdb_layers.py "$PWD/runs/phase209" first.
async function gdbOpen({call,toolbar,source=toolbar,capture,folderFiles,save,reopen}){
  const wait=async(f,label)=>{
    for(let i=0;i<400;i++){if(await f())return;await new Promise(r=>setTimeout(r,50))}
    throw Error('FileGDB '+label+' '+await toolbar(()=>document.querySelector('[role=alert]')?.textContent));
  };
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')),'ready');
  if(capture)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  await call('geoda_connect_source',{source:'file',format:'gdb',layer:'projected'});
  await wait(()=>source(()=>!!document.querySelector('#database209-folder')),'format');
  const setFolder=async parts=>{
    parts??=await (await fetch('/folder209.json')).json();
    const input=document.querySelector('#database209-folder');
    if(!input.webkitdirectory||!input.multiple)throw Error('Not a directory chooser');
    const t=new DataTransfer();
    for(const [name,base64] of Object.entries(parts)){
      const f=new File([Uint8Array.from(atob(base64),x=>x.charCodeAt(0))],name);
      t.items.add(f);
    }
    input.files=t.files;
    for(const f of input.files)Object.defineProperty(f,'webkitRelativePath',{value:'towns209.gdb/'+f.name});
    input.dispatchEvent(new Event('change',{bubbles:true}));
  };
  if(folderFiles)await folderFiles(setFolder);else await source(setFolder);
  await wait(()=>source(()=>{
    const issue=document.querySelector('#connect-source [role=alert]');
    if(issue)throw Error(issue.textContent);
    return !!document.querySelector('#database45-layer');
  }),'list');
  const options=await source(async()=>{
    const q=s=>document.querySelector(s),sel=q('#database45-layer');
    if(sel.value!=='projected'||sel.options.length!==2||sel.options[0].value!=='towns')throw Error(sel.innerHTML);
    sel.value='projected';sel.dispatchEvent(new Event('change',{bubbles:true}));
    await new Promise(requestAnimationFrame);
    const d=q('#database45-info').dataset;
    if(d.size!=='2'||d.crs!=='EPSG:3857')throw Error(JSON.stringify(d));
    return Array.from(sel.options,o=>o.innerText);
  });
  if(capture)await capture('connect');
  await source(()=>document.querySelector('#connect-open').click());
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')),'open');
  const check=async()=>{
    const {epoch}=await call('geoda_workspace_state',{});
    const info=await call('geoda_project_info',{epoch});
    if(info.layer!=='projected'||info.sourceEpsg!==3857||info.records!==2||info.fields!==3||info.boundsWgs84.some((v,i)=>Math.abs(v-[-87.69,41.88,-87.65,41.90][i])>1e-7))throw Error(JSON.stringify(info));
    const rows=(await call('geoda_table_read',{epoch,fields:['code','City','count'],limit:4})).rows;
    if(JSON.stringify(rows.map(r=>r.values))!==JSON.stringify([['001','Chicago',10],['002','Evanston',11]]))throw Error(JSON.stringify(rows));
    return {rows,info};
  };
  const initial=await check();
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));

  const restored=await check();
  if(JSON.stringify(initial.rows)!==JSON.stringify(restored.rows))throw Error('Keys');
  return {options,...restored};
}
module.exports={gdbOpen};
