// Generate the point and attribute fixtures with filegdb_tables.py and convert with ogr2ogr.
async function packageTables({call,toolbar,source=toolbar,capture,fixture,save,reopen}){
  const wait=async(f,label)=>{
    for(let i=0;i<350;i++){if(await f())return;await new Promise(r=>setTimeout(r,50))}
    throw Error('GeoPackage '+label+' '+await toolbar(()=>document.querySelector('[role=alert]')?.textContent));
  };
  const ready=()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled'));
  const opened=()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled'));
  const close=async()=>{
    await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
    await wait(ready,'empty workspace');
  };
  const check=async()=>{
    const {epoch}=await call('geoda_workspace_state',{});
    const {rows}=await call('geoda_table_read',{epoch,fields:['code','title','n','average'],limit:5});
    const expected=[['008','East',20,null],['009','市中心',15,-0.7]];
    if(JSON.stringify(rows.map(r=>r.values))!==JSON.stringify(expected))throw Error(JSON.stringify(rows));
    return rows;
  };
  await wait(ready,'toolbar');
  if(capture)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const choices=[];
  for(const layer of [undefined,'Annual']){
    await call('geoda_connect_source',{source:'file',format:'gpkg',...(layer?{layer}:{})});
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
    const choice=await source(()=>{
      const sel=document.querySelector('#database45-layer'),desc=document.querySelector('#database45-info');
      if(sel.options.length!==2||sel.options[0].value!=='towns'||sel.options[1].value!=='Annual')throw Error(sel.outerHTML);
      return [sel.value,desc.textContent];
    });
    if(choice[0]!== (layer||'towns')||(layer?choice[1]!== (capture?'无几何':'No geometry'):!choice[1].includes('4326')))throw Error(JSON.stringify(choice));
    choices.push(choice);
    if(capture&&layer)await capture('connect');
    await source(()=>document.querySelector('#database45-layer').dispatchEvent(new MouseEvent('dblclick',{bubbles:true})));
    await wait(opened,'open');
    const {epoch}=await call('geoda_workspace_state',{});
    const info=await call('geoda_project_info',{epoch});
    if(info.layer!==choice[0]||info.sourceFile!=='Mixed433.gpkg'||info.sourceType!=='GeoPackage')throw Error(JSON.stringify(info));
    if(!layer){
      if(info.records!==1||info.sourceEpsg!==4326)throw Error('Spatial');
      await close();
    }else{
      if(info.records!==2||info.fields!==5||info.boundsWgs84)throw Error(JSON.stringify(info));
      await check();
    }
  }
  await save(wait);
  await close();
  await reopen();
  await wait(opened,'restore');
  return {choices,restored:await check()};
}
module.exports={packageTables};
