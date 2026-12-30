async function attach(name,encoded){
  const transfer=new DataTransfer();
  const data=encoded?Uint8Array.from(atob(encoded),ch=>ch.charCodeAt(0)):await (await fetch('/'+name)).blob();
  transfer.items.add(new File([data],name));
  const input=document.querySelector('#shape-ref');
  input.files=transfer.files;
  input.dispatchEvent(new Event('change',{bubbles:true}));
  return true;
}
async function referenceGrid({call,menu,toolbar,table=toolbar,capture,gridDatabase,exportFormat}){
  const wait=async(f,label)=>{
    for(let i=0;i<500;i++){if(await f())return;await new Promise(r=>setTimeout(r,35))}
    throw Error(String(label)+' '+await table(()=>document.querySelector('#shape-dialog,.tool-error')?.innerText));
  };
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')),'Startup');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const opts={name:'Cells390',rows:10,columns:5,saveAs:'geojson',epoch:'empty',referenceLayer:'projected'};
  const enter=async(options,file)=>{
    const res=await call('geoda_create_grid',options);
    if(!res.awaitingInput||res.rows!==50)throw Error(JSON.stringify(res));
    await wait(()=>table(()=>!!document.querySelector('#shape-ref:enabled')),'Reference');
    if(gridDatabase)await gridDatabase(file);else await attach(file);
    await wait(()=>table(()=>{
      const q=s=>document.querySelector(s),error=q('#shape-dialog [role=alert]');
      if(q('#shape-ref:enabled')&&error)throw Error(error.innerText);
      return !!q('#shape-ref-info')&&!!q('#shape-save:enabled');
    }),'Extent');
    return table(()=>{
      const q=s=>document.querySelector(s);
      if(!q('#grid-epsg:disabled')||q('#shape-rows').value!=='10'||q('#shape-columns').value!=='5')throw Error('Grid fields');
      return {layer:q('#grid-reference-layer').value,crs:Number(q('#grid-epsg').value),title:q('#shape-title').innerText,
        bounds:[0,1,2,3].map(i=>Number(q('#shape-bound-'+i).value)),points:q('#shape-ref-info').dataset.vertices};
    });
  };
  for(const bad of [{referenceLayer:'../cities'},{epsg:4326},{bounds:[0,0,1,1]}]){
    let rejected=false;
    try{await call('geoda_create_grid',{...opts,...bad})}catch{rejected=true}
    if(!rejected)throw Error('Conflict '+JSON.stringify(bad));
  }
  const projected=await enter(opts,'towns207.sqlite');
  const x=lon=>lon*Math.PI/180*6378137,y=lat=>Math.log(Math.tan(Math.PI/4+lat*Math.PI/360))*6378137;
  const bounds=[x(-87.69),y(41.88),x(-87.65),y(41.9)];
  if(projected.layer!=='projected'||projected.crs!==3857||projected.points!=='2'||bounds.some((v,i)=>Math.abs(v-projected.bounds[i])>1e-5))throw Error(JSON.stringify(projected));
  if(capture)await capture('table');
  await table(()=>document.querySelector('#shape-save').click());
  await wait(()=>table(()=>document.querySelector('#export-format')?.value==='geojson'),'Save as');
  const out=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(await exportFormat('Cells390.geojson',wait)),c=>c.charCodeAt(0))));
  const xy=out.features.flatMap(f=>f.geometry.coordinates[0]);
  const lon=xy.map(c=>c[0]),lat=xy.map(c=>c[1]);
  if(out.features.length!==50||[Math.min(...lon),Math.min(...lat),Math.max(...lon),Math.max(...lat)].some((v,i)=>Math.abs(v-[-87.69,41.88,-87.65,41.9][i])>1e-7))throw Error('Geographic bounds');
  await table(()=>document.querySelector('#export-cancel').click());
  await wait(()=>table(()=>document.querySelector('#grid-reference-layer')?.value==='projected'),'Return');
  await table(()=>{
    const s=document.querySelector('#grid-reference-layer');s.value='towns';s.dispatchEvent(new Event('change',{bubbles:true}));
  });
  await wait(()=>table(()=>document.querySelector('#grid-epsg')?.value==='4326'&&document.querySelector('#shape-ref-info')?.dataset.features==='3'),'Switch');
  if(!(await state()).empty)throw Error('Modified empty workspace');
  await table(()=>document.querySelector('#shape-cancel').click());
  await wait(()=>toolbar(()=>!document.querySelector('#shape-dialog')&&!!document.querySelector('[data-tool=OPEN]:enabled')),'Close');
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  const gpkg=await enter({...opts,epoch,referenceLayer:'cities',saveAs:'shp'},'Grid390.gpkg');
  if(gpkg.layer!=='cities'||gpkg.points!=='3'||gpkg.crs!==4326||gpkg.bounds.join()!=='-87.73,41.88,-87.65,41.92'||(await state()).epoch!==epoch)throw Error(JSON.stringify(gpkg));
  return {projected,gpkg,cells:out.features.length};
}
module.exports={attach,referenceGrid};
