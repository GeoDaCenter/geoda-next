// Volume I 2.5.3 and 3.2.3. Collect the data and the independent project.
async function saveSelected({call,toolbar,menu,table=toolbar,capture,exportPair,reopen}){
  const wait=async(f,label)=>{
    for(let i=0;i<400;i++){
      if(await f())return;
      await new Promise(r=>setTimeout(r,35));
    }
    throw Error('Save As '+(label||f)+' '+await table(()=>document.querySelector('[role=alert]')?.innerText));
  };
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Carjackings');
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('File','table-export-selected');
  }else{
    await toolbar(()=>document.querySelector('[data-menu=File]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=table-export-selected]')));
    await toolbar(()=>document.querySelector('[data-command=table-export-selected]').click());
  }
  await wait(()=>table(()=>!!document.querySelector('#export-empty')));
  await table(()=>document.querySelector('#export-empty button').click());
  const state=()=>call('geoda_workspace_state',{});
  let {revision}=await state();
  const keys=[];
  for(let offset=0;offset<1412;offset+=200){
    const {rows}=await call('geoda_table_read',{epoch,fields:['Date'],offset,limit:200});
    for(const row of rows)if(row.values[0].startsWith('11/'))keys.push(row.key);
  }
  if(keys.length!==207)throw Error('Unexpected November count '+keys.length);
  for(let i=0;i<keys.length;i+=100){
    ({revision}=await call('geoda_selection',{epoch,revision,mode:i?'add':'replace',keys:keys.slice(i,i+100)}));
  }
  let rejected=0;
  for(const bad of [{filename:'../unsafe'},{format:'geojson',epsg:3857}]){
    try{await call('geoda_save_as',{epoch,...bad})}catch{rejected++}
  }
  if(rejected!==2)throw Error('Invalid file settings accepted');
  const full=await call('geoda_save_as',{epoch});
  await wait(()=>table(()=>!!document.querySelector('#export-cancel')));
  if(full.rows!==1412||await table(()=>document.querySelector('#export-project').checked))throw Error('Scope or project default');
  await table(()=>document.querySelector('#export-cancel').click());
  const preset=await call('geoda_save_as',{epoch,filename:'November',selectedOnly:true,format:'gpkg',epsg:32616,createProject:true});
  if(preset.rows!==207||!preset.awaitingInput)throw Error('Scope '+JSON.stringify(preset));
  await wait(()=>table(()=>!!document.querySelector('#export-save:enabled')&&document.querySelector('#export-name')?.value==='November'));
  const title=await table(()=>{
    const q=s=>document.querySelector(s);
    if(!q('#export-project').checked||q('#export-format').value!=='gpkg'||!q('#export-proj4').value.includes('+zone=16'))
      throw Error('Incorrect CRS or format');
    return q('#export-dialog h1').textContent;
  });
  if(title!==(menu?'选中记录另存为':'Save Selected As'))throw Error(title);
  if(capture)await capture('table');
  await exportPair(wait);
  const original=await state();
  if(original.epoch!==epoch||original.selectedCount!==207||original.revision!==revision)throw Error('Changed source');
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  const {epoch:next}=await state();
  const copy=await call('geoda_project_info',{epoch:next});
  if(copy.layer!=='November'||copy.layerCount!==1||copy.selected||copy.sourceEpsg!==32616||copy.records!==207)throw Error(JSON.stringify(copy));
  const restored=[];
  for(const offset of [0,200]){
    const {rows}=await call('geoda_table_read',{epoch:next,fields:['Date'],offset,limit:200});
    restored.push(...rows.map(r=>r.key));
  }
  if(JSON.stringify(keys)!==JSON.stringify(restored))throw Error('Changed source keys');
  return {title,copy,rejected};
}
module.exports={saveSelected};
