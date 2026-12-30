async function attach(xml){
  const input=document.querySelector('#shape-ref');
  if(!input.accept.includes('.kml'))throw Error(input.accept);
  const drop=new DataTransfer();
  drop.items.add(new File([xml],'Folders374.kml'));
  input.files=drop.files;
  input.dispatchEvent(new Event('change',{bubbles:true}));
  return true;
}
async function kmlGrid({call,menu,toolbar,table=toolbar,capture,drive,exportFormat}){
  const wait=async(f,label)=>{
    for(let i=0;i<500;i++){if(await f())return;await new Promise(r=>setTimeout(r,35))}
    throw Error(String(label)+' '+await table(()=>document.querySelector('#shape-dialog,.tool-error')?.innerText));
  };
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')),'Startup');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const opts={name:'Cells437',rows:10,columns:5,saveAs:'geojson',epoch:'empty',referenceLayer:'Schools'};
  const enter=async(options)=>{
    const res=await call('geoda_create_grid',options);
    if(!res.awaitingInput||res.rows!==50)throw Error(JSON.stringify(res));
    await wait(()=>table(()=>!!document.querySelector('#shape-ref:enabled')),'Reference');
    await drive('table',attach,require('./folder-kml.cjs').xml);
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
  const schools=await enter(opts);
  const bounds=[-87.65,41.88,-87.63,41.9];
  if(schools.layer!=='Schools'||schools.crs!==4326||schools.points!=='3'||bounds.join()!==schools.bounds.join())throw Error(JSON.stringify(schools));
  if(capture)await capture('table');
  await table(()=>document.querySelector('#shape-save').click());
  await wait(()=>table(()=>document.querySelector('#export-format')?.value==='geojson'),'Save as');
  const out=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(await exportFormat('Cells437.geojson',wait)),c=>c.charCodeAt(0))));
  const xy=out.features.flatMap(f=>f.geometry.coordinates[0]);
  const lon=xy.map(c=>c[0]),lat=xy.map(c=>c[1]);
  if(out.features.length!==50||[Math.min(...lon),Math.min(...lat),Math.max(...lon),Math.max(...lat)].some((v,i)=>Math.abs(v-bounds[i])>1e-7))throw Error('Geographic bounds');
  await table(()=>document.querySelector('#export-cancel').click());
  await wait(()=>table(()=>document.querySelector('#grid-reference-layer')?.value==='Schools'),'Return');
  await table(()=>{
    const s=document.querySelector('#grid-reference-layer');s.value='Districts';s.dispatchEvent(new Event('change',{bubbles:true}));
  });
  await wait(()=>table(()=>document.querySelector('#grid-epsg')?.value==='4326'&&document.querySelector('#shape-ref-info')?.dataset.features==='1'),'Switch');
  if(!(await state()).empty)throw Error('Modified empty workspace');
  const district=await table(()=>[0,1,2,3].map(i=>Number(document.querySelector('#shape-bound-'+i).value)));
  if(district.join()!=='-87.8,41.8,-87.6,42')throw Error(JSON.stringify(district));
  return {schools,district,cells:out.features.length};
}
module.exports={kmlGrid};
