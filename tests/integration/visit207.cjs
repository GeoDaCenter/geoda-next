// Run python3 tests/integration/spatialite207.py "$PWD/runs/phase207" first.
async function sqliteOpen({call,toolbar,source=toolbar,capture,fixture,save,reopen}){
  const wait=async(f,label)=>{
    for(let i=0;i<400;i++){if(await f())return;await new Promise(r=>setTimeout(r,50))}
    throw Error('SQLite '+label+' '+await toolbar(()=>document.querySelector('[role=alert]')?.textContent));
  };
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')),'ready');
  if(capture)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  await call('geoda_connect_source',{source:'file',format:'sqlite'});
  await wait(()=>source(()=>document.querySelector('#input-file82')?.value==='sqlite'),'format');
  if(fixture){
    fixture('towns207.sqlite');
    await source(()=>document.querySelector('#connect-file').click());
  }else await toolbar(async()=>{
    const file=new File([await (await fetch('/towns207.sqlite')).blob()],'towns207.sqlite');
    const list=new DataTransfer();
    list.items.add(file);
    document.querySelector('#connect-source').dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:list}));
  });
  await wait(()=>source(()=>{
    const issue=document.querySelector('#connect-source [role=alert]');
    if(issue)throw Error(issue.textContent);
    return !!document.querySelector('#database45-layer');
  }),'list');
  const options=await source(async()=>{
    const q=s=>document.querySelector(s),sel=q('#database45-layer');
    if(sel.value!=='towns'||sel.options.length!==2||q('#database45-info').dataset.crs!=='EPSG:4326')throw Error(sel.innerHTML);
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
    if(info.sourceEpsg!==3857||info.records!==2||info.fields!==3||info.boundsWgs84.some((v,i)=>Math.abs(v-[-87.69,41.88,-87.65,41.90][i])>1e-7))throw Error(JSON.stringify(info));
    const rows=(await call('geoda_table_read',{epoch,fields:['code','city','count'],limit:4})).rows;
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
module.exports={sqliteOpen};
