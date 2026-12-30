async function repairMap({call,toolbar,menu,drive,capture}){
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const weights=args=>call('geoda_weights',{epoch,...args});
  await weights({action:'create',kind:'knn',k:4,idField:'area_num_1',name:'K4'});
  await weights({action:'create',kind:'inclusive',matrices:['K4'],name:'Classic230symmetric'});
  const state=()=>call('geoda_workspace_state',{});
  async function wait(f){
    for(let i=0;i<430;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f)+' '+JSON.stringify((await state()).windows.map(w=>[w.kind,w.ready,w.fields,w.options.k])));
  }
  const fields=['TOT_POP','WHITE','UNEMP'];
  const {view:k}=await call('geoda_view_open',{epoch,kind:'kmeans',fields,k:4,seed:1,starts:150,maxIterations:1000,components:0});
  epoch=(await call('geoda_cluster_save',{epoch,id:k.id,field:'KM280'})).epoch;
  const open=indicator=>call('geoda_view_open',{epoch,kind:'makespatial',indicator,weights:'active',fields});
  const {view:r}=await open('KM280');
  const expected=r.summary.counts;
  if(r.summary.alreadyConnected||!r.summary.changed||r.summary.components.some(c=>c!==1))throw Error(JSON.stringify(r.summary));
  const update=sourceClusters=>call('geoda_view_update',{epoch,id:r.id,sourceClusters});
  await update(true);
  const publish=()=>call('geoda_cluster_save',{epoch,id:r.id,field:'SC280',openMap:true});
  let rejected=false;
  try{await publish()}catch(e){rejected=e.message.includes('contiguous')}
  if(!rejected||(await state()).epoch!==epoch)throw Error('Published unrepaired groups');
  await update(false);
  const {rows}=await call('geoda_cluster_rows',{epoch,id:r.id});
  const saved=await publish();
  if(!saved.mapId)throw Error(JSON.stringify(saved));
  epoch=saved.epoch;
  const m=await wait(async()=>(await state()).windows.find(w=>w.id===saved.mapId&&w.ready));
  if(m.options.clusterSource!=='makespatial'||m.summary.maps[0].counts.join()!==expected.join())throw Error('Repair legend');
  const table=await call('geoda_table_read',{epoch,fields:['KM280','SC280'],limit:100});
  if(table.rows.length!==77||table.rows.some((v,i)=>v.values[1]!==rows[i].cluster))throw Error('Wrong output column');
  if(capture)await capture('repair-map','[data-panel="SC280"]');
  const {view:ready}=await open('SC280');
  if(!ready.summary.alreadyConnected||ready.summary.changed!==0)throw Error('No-op warning missing');
  const status=await drive('study',async()=>{
    const node=()=>document.querySelector('[data-already-connected]');
    for(let i=0;i<300&&!node();i++)await new Promise(r=>setTimeout(r,20));
    return node()?.textContent;
  },'repairMap280');
  if(!status||menu&&!status.includes('已连通'))throw Error('Missing warning '+status);
  return {expected,changed:r.summary.changed,status,rows:table.rows.length};
}
module.exports={repairMap};
