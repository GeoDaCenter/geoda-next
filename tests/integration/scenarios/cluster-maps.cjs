// Vol. II figs. 6.16 and 7.2. One independently editable map per saved label field.
async function clusterMap({call,toolbar,drive,menu,capture,save,reopen}){
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  async function wait(f){
    for(let i=0;i<450;i++){const value=await f();if(value)return value;await new Promise(r=>setTimeout(r,30))}
    throw Error(String(f)+' '+JSON.stringify((await state()).windows.map(w=>[w.kind,w.fields,w.ready])));
  }
  const fields=['TOT_POP','WHITE','UNEMP'];
  const open=async kind=>(await call('geoda_view_open',{epoch,kind,fields,k:4,seed:1})).view;
  const fit=await open('kmeans');
  const rows=async id=>(await call('geoda_cluster_rows',{epoch,id,limit:100})).rows;
  const means=await rows(fit.id);
  const keys=means.slice(0,22).map(r=>r.key);
  await call('geoda_selection',{epoch,revision:(await state()).revision,mode:'replace',keys});
  await drive('study',async()=>{
    const q=s=>document.querySelector('.gdn-models '+s);
    for(let i=0;i<350&&!q('#model-publish:enabled');i++)await new Promise(r=>setTimeout(r,25));
    if(window.study&&!q('#model-publish').innerText.includes('运行并显示地图'))throw Error('Translation');
    const el=q('[data-cluster-output]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'CL265');
    el.dispatchEvent(new Event('input',{bubbles:true}));
    await new Promise(requestAnimationFrame);
    q('#model-publish').click();
  },'clusterMap265');
  // Avoid racing a workspace read with the UI's asynchronous table edit.
  if(!menu)await wait(()=>toolbar(()=>!!document.querySelector('[data-panel="CL265"]')));
  async function verify(kind,field,expected){
    const map=await wait(async()=>(await state()).windows.find(w=>w.ready&&w.kind==='mapView'&&w.fields[0]===field));
    const s=await state();
    epoch=s.epoch;
    const {rows}=await call('geoda_table_read',{epoch,fields:[field],limit:100});
    const counts=[1,2,3,4].map(c=>expected.filter(r=>r.cluster===c).length);
    if(counts.join()!==(kind==='kmeans'?'36,22,15,4':'30,21,14,12')||rows.length!==77||rows.some((r,i)=>r.values[0]!==expected[i].cluster)||map.summary.maps[0].counts.join()!==counts.join()||
        map.options.clusterSource!==kind||map.options.style!=='unique'||map.options.colors[3]!=='#33a02c'||
        !s.windows.some(w=>w.kind===kind)||s.selectedCount!==22)
      throw Error(JSON.stringify([counts,s.selectedCount,map]).slice(0,680));
    return map;
  }
  const a=await verify('kmeans','CL265',means);
  if(capture)await capture('cluster-map');
  const second=await open('kmedians');
  const medians=await rows(second.id);
  const publish=field=>call('geoda_cluster_save',{epoch,id:second.id,field,openMap:true});
  let refused=false;
  try{await publish('cl265')}catch{refused=true}
  if(!refused||(await state()).epoch!==epoch)throw Error('Collision');
  const result=await publish('CL266');
  const b=await verify('kmedians','CL266',medians);
  if(result.mapId!==b.id)throw Error(JSON.stringify(result));
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));

  await wait(async()=>(await state()).windows.filter(w=>w.ready&&w.kind==='mapView').length===2);
  await verify('kmeans','CL265',means);
  await verify('kmedians','CL266',medians);
  return {means:a.summary.maps[0].counts,medians:b.summary.maps[0].counts,selected:22,restored:2};
}
module.exports={clusterMap};
