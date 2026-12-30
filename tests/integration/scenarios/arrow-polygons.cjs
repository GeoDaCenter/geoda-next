// Save Selected As → GeoArrow in classic GeoDa (38 Oaxaca municipalities).
// Recreate the relevant columns without a GUI using tests/reference/arrow_polygons.py.
async function arrowPolygons({call,toolbar,source=toolbar,fixture,capture}){
  const wait=async(f,label)=>{
    for(let i=0;i<440;i++){if(await f())return;await new Promise(r=>setTimeout(r,30))}
    throw Error(label+' '+await toolbar(()=>document.body.innerText.slice(-260)));
  };
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')),'startup');
  if(fixture)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  await call('geoda_connect_source',{source:'file',format:'arrow'});
  await wait(()=>source(()=>document.querySelector('#input-file82')?.value==='arrow'),'format');
  if(fixture){
    fixture('OaxacaPolys476.arrow');
    await source(()=>document.querySelector('#connect-file').click());
  }else await toolbar(async()=>{
    const list=new DataTransfer();
    list.items.add(new File([await (await fetch('/OaxacaPolys476.arrow')).blob()],'OaxacaPolys476.arrow'));
    document.querySelector('#connect-source').dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:list}));
  });
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')),'Arrow import');
  const {epoch}=await call('geoda_workspace_state',{});
  const info=await call('geoda_project_info',{epoch});
  const fields=['ID','id_1','mun_name','Shape_Area','ppov_20'];
  const {rows}=await call('geoda_table_read',{epoch,fields,limit:40});
  const {rows:points}=await call('geoda_geometry',{epoch,method:'centroid',limit:40});
  if(info.sourceEpsg!==4326||info.records!==38||rows.length!==38||points.length!==38||
    !info.boundsWgs84.every((v,i)=>Math.abs(v-[-97.400355,16.886380,-96.512453,17.578029][i])<1e-6))
    throw Error(JSON.stringify(info));
  const [id,text,place,area,poverty]=rows[0].values;
  if(id!==20174||text!=='20174'||place!=='Ánimas Trujano'||area!==.000256272998387||poverty!==39.8)throw Error(JSON.stringify(rows[0]));
  for(const [i,id,x,y] of [[14,20115,-96.69561506469599,16.941142321901093],
    [25,20350,-96.67970734032761,17.045304639814418],[28,20390,-96.69111152775137,17.064975273148963]]){
    const p=points[i];
    if(rows[i].values[0]!==id||rows[i].key!==p.key||!(Math.hypot(p.x-x,p.y-y)<1e-9))throw Error(JSON.stringify([rows[i],p]));
  }
  const {view}=await call('geoda_view_open',{epoch,kind:'mapView',fields:['ppov_20'],style:'geoquantile',k:5});
  const counts=view.summary.maps[0].counts;
  if(counts.reduce((a,b)=>a+b,0)!==38)throw Error('Classification '+counts);
  return {rows:rows.length,fields:info.fields,place,area,counts,multipart:3};
}
module.exports={arrowPolygons};
