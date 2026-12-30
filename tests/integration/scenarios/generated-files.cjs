async function generatedFiles({call,toolbar,menu,table=toolbar,capture,exportFormat}){
  const wait=async(f,label)=>{
    for(let i=0;i<550;i++){if(await f())return;await new Promise(r=>setTimeout(r,38))}
    throw Error('Grid '+(label||f)+' '+await table(()=>document.querySelector('[role=alert]')?.innerText));
  };
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Carjackings');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const start=await state(),files={};
  const grid={epoch,rows:2,columns:3,bounds:[0,0,3000,2000],epsg:3857};
  const close=async()=>{
    await table(()=>document.querySelector('#export-close').click());
    await wait(()=>table(()=>!document.querySelector('#export-dialog')));
  };
  for(const format of ['gpkg','arrow','parquet','sqlite','tab','mif','gdb','gml','kml','dbf','ods','csv','points']){
    const name='Cells338_'+format;
    const saveAs=format==='points'?'csv':format;
    if(format==='points')await call('geoda_points_from_table',{epoch,name,x:'Longitude',y:'Latitude',saveAs});
    else await call('geoda_create_grid',{...grid,name,saveAs});
    await wait(()=>table(()=>!!document.querySelector('#export-save:enabled')),format);
    const choice=await table(()=>{
      const el=document.querySelector('#export-format');
      if(el.options.length!==14)throw Error('File menu '+el.options.length);
      if(el.value==='csv')document.querySelector('#export-xy').click();
      return el.value;
    });
    if(choice!==saveAs)throw Error('Preset '+choice);
    if(capture&&format==='gpkg')await capture('table');
    const file=name+'.'+(['gdb','tab','mif'].includes(saveAs)?'zip':saveAs);
    const bytes=await exportFormat(file,wait);
    if(format==='points'){
      const csv=new TextDecoder().decode(Uint8Array.from(atob(bytes),c=>c.charCodeAt(0)));
      const lines=csv.trim().split('\r\n');
      if(lines.length!==1413||!lines[0].endsWith(',X,Y'))throw Error('Coordinates '+lines[0]);
      files[file]=lines.length-1;
    }else files[file]=bytes;
    await close();
  }
  const filename=menu?'Mesh_desktop':'Mesh_web';
  await call('geoda_create_grid',{...grid,name:filename,saveAs:'postgis'});
  await wait(()=>table(()=>!!document.querySelector('#database-host:enabled')&&!!document.querySelector('#export-save:enabled')),'Database');
  await table(async()=>{
    const q=s=>document.querySelector(s),tick=()=>new Promise(r=>setTimeout(r,25));
    if(!q('#export-database').checked||q('#export-project').checked||q('#export-crs').value!=='3857')throw Error('Preset');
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
  if(!status.includes('public.'+filename)||(status.match(/6/g)||[]).length!==1)throw Error(status);

  const final=await state();
  if(final.epoch!==epoch||final.revision!==start.revision||final.layers.length!==start.layers.length)throw Error('Source changed');
  return {files,status};
}
module.exports={generatedFiles};
