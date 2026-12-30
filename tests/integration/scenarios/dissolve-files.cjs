async function dissolveFiles({call,toolbar,menu,table=toolbar,capture,exportFormat}){
  const wait=async(f,label)=>{
    for(let i=0;i<550;i++){if(await f())return;await new Promise(r=>setTimeout(r,38))}
    throw Error('Dissolve '+(label||f)+' '+await table(()=>document.querySelector('[role=alert]')?.innerText));
  };
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const start=await state(),files={};
  const group='districtno',fields=['2000_POP','2010_POP','TOT_POP'];
  const input=await call('geoda_table_read',{epoch,fields:[group,...fields],limit:100});
  const reference=Array.from({length:9},(_,i)=>{
    const records=input.rows.filter(r=>r.values[0]===i+1);
    return [i+1,records.length,...fields.map((_,j)=>records.reduce((sum,r)=>sum+r.values[j+1],0))];
  });

  const save=(saveAs,output,options={})=>call('geoda_dissolve',
    {epoch,group,fields,aggregate:'sum',output,saveAs,...options});
  for(const options of [{apply:true},{epsg:3857}]){
    let rejected=false;
    try{await save('geojson','Districts',options)}catch{rejected=true}
    if(!rejected)throw Error('Conflicting options');
  }
  const close=async()=>{
    await table(()=>document.querySelector('#export-close').click());
    await wait(()=>table(()=>!document.querySelector('#export-dialog')));
  };
  for(const format of ['geojson','gpkg','arrow','parquet','sqlite','tab','mif','gdb','gml','kml','dbf','ods','csv']){
    const name='Areas341_'+format;
    const projected=!['geojson','kml','csv','dbf','ods'].includes(format);
    const preset=await save(format,name,projected?{epsg:3857}:{});
    if(preset.total!==9||!preset.awaitingInput)throw Error('Plan');
    await wait(()=>table(()=>!!document.querySelector('#export-save:enabled')),format);
    const choice=await table(()=>{
      const el=document.querySelector('#export-format');
      if(el.options.length!==14||document.querySelector('#export-project'))throw Error('File menu');
      if(el.value==='csv')document.querySelector('#export-xy').click();
      return el.value;
    });
    if(choice!==format)throw Error('Preset '+choice);
    if(capture&&format==='gpkg')await capture('table');
    const file=name+'.'+(['gdb','tab','mif'].includes(format)?'zip':format);
    try{files[file]=await exportFormat(file,wait)}
    catch(e){throw Error(format+' '+e.message)}
    await close();
  }
  const filename=menu?'Areas_desktop':'Areas_web';
  await save('postgis',filename,{epsg:3857});
  await wait(()=>table(()=>!!document.querySelector('#database-host:enabled')&&!!document.querySelector('#export-save:enabled')),'Database');
  await table(async()=>{
    const q=s=>document.querySelector(s),tick=()=>new Promise(r=>setTimeout(r,25));
    if(!q('#export-database').checked||q('#export-project')||q('#export-crs').value!=='3857')throw Error('Preset');
    for(const [k,v] of Object.entries({host:'127.0.0.1',port:'49632',database:'postgres',user:'writer333',password:'fixture-only-333'})){
      const el=q('#database-'+k);
      if(el.readOnly){if(el.value!==v)throw Error('Gateway');continue}
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,v);
      el.dispatchEvent(new Event('input',{bubbles:true}));
      await tick();
    }
    if(q('#database-password').type!=='password')throw Error('Password field');
  });

  await table(()=>document.querySelector('#export-save').click());
  await wait(()=>table(()=>{
    const error=document.querySelector('.tool-error');
    if(error)throw Error(error.textContent);
    return !!document.querySelector('#export-result');
  }),'create');
  const status=await table(()=>document.querySelector('#export-result').textContent);
  if(!status.includes('public.'+filename)||!status.includes('9'))throw Error(status);

  const final=await state();
  if(final.epoch!==epoch||final.revision!==start.revision||final.layers.length!==start.layers.length)throw Error('Source changed');
  return {files,status,reference};
}
module.exports={dissolveFiles};
