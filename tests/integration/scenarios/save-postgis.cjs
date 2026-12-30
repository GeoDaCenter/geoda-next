async function savePostgis({call,toolbar,menu,table=toolbar,capture}){
  const wait=async(f,label)=>{
    for(let i=0;i<400;i++){
      if(await f())return;
      await new Promise(r=>setTimeout(r,35));
    }
    throw Error('Save As '+(label||f)+' '+await table(()=>document.querySelector('[role=alert]')?.innerText));
  };
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Carjackings');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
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
  const filename=menu?'November_desktop':'November_web';
  const options={epoch,format:'postgis',filename,selectedOnly:true,epsg:32616};
  let refused=false;
  try{await call('geoda_save_as',{...options,password:'ignore'})}catch{refused=true}
  if(!refused)throw Error('Credentials accepted by tool');
  const preset=await call('geoda_save_as',options);
  if(preset.rows!==207||!preset.awaitingInput)throw Error('Missing user step');
  await wait(()=>table(()=>!!document.querySelector('#database-host:enabled')&&!!document.querySelector('#export-save:enabled')),'Database');
  await table(async()=>{
    const q=s=>document.querySelector(s),tick=()=>new Promise(r=>setTimeout(r,25));
    if(!q('#export-database').checked||q('#export-project').checked||q('#export-crs').value!=='32616')throw Error('Preset');
    for(const [k,v] of Object.entries({host:'127.0.0.1',port:'49632',database:'postgres',user:'writer333',password:'fixture-only-333'})){
      const el=q('#database-'+k);
      if(el.readOnly){if(el.value!==v)throw Error('Gateway');continue}
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,v);
      el.dispatchEvent(new Event('input',{bubbles:true}));
      await tick();
    }
    if(q('#database-password').type!=='password')throw Error('Password field');
  });
  if(capture)await capture('table');
  await table(()=>document.querySelector('#export-save').click());
  await wait(()=>table(()=>{
    const error=document.querySelector('.tool-error');
    if(error)throw Error(error.textContent);
    return !!document.querySelector('#export-result');
  }),'create');
  const status=await table(()=>document.querySelector('#export-result').textContent);
  if(!status.includes('public.'+filename)||!status.includes('207'))throw Error(status);
  const final=await state();
  if(final.revision!==revision||final.selectedCount!==207||final.epoch!==epoch)throw Error('Source changed');
  return {keys,status};
}
module.exports={savePostgis};
