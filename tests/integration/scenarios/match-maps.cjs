async function matchMaps({call,toolbar,menu,drive,capture,save,reopen}){
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Ceara');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  async function wait(f){
    for(let i=0;i<430;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f)+' '+JSON.stringify((await state()).windows.map(w=>[w.kind,w.ready,w.fields,w.options.k])));
  }
  const {view}=await call('geoda_view_open',{epoch,kind:'match22',
    fields:['mobility','environ','housing','sanitation','infra','gdpcap'],originIndicator:'skater',targetIndicator:'kmeans',originIds:[2],k:12});
  const read=async id=>{
    const all=[];
    for(const offset of [0,100])all.push(...(await call('geoda_cluster_rows',{epoch,id,offset,limit:100})).rows);
    return all.map(r=>r.targetId);
  };
  const labels=await read(view.id);
  await drive('study',async()=>{
    for(let i=0;i<250&&!document.querySelector('[data-unmatched="143"]');i++)await new Promise(r=>setTimeout(r,25));
    document.querySelector('[data-match-publish]').click();
  },'matchMaps279');
  if(menu)await drive('study',()=>true,'map');
  else await wait(()=>toolbar(()=>!!document.querySelector('[data-panel="CL_COM"]')));
  const current=field=>wait(async()=>(await state()).windows.find(w=>w.ready&&w.kind==='mapView'&&w.fields[0]===field));
  const verify=async (field,ids,expected)=>{
    const m=await current(field);
    epoch=(await state()).epoch;
    const map=m.summary.maps[0],unmatched=expected.filter(x=>x==null).length;
    const counts=ids.map(i=>expected.filter(v=>v===i).length);
    if(unmatched)counts.push(unmatched);
    if(m.options.matchIds?.join()!==ids.join()||map.counts.join()!==counts.join()||map.labels.join()!==ids.join()+(unmatched?',Unmatched':''))throw Error(JSON.stringify(m));
    for(const offset of [0,100]){
      const {rows}=await call('geoda_table_read',{epoch,fields:[field],offset,limit:100});
      if(rows.length!==Math.min(100,184-offset)||rows.some((r,i)=>r.values[0]!==expected[offset+i]))throw Error('Target IDs '+field);
    }
    return map.counts;
  };
  const bins=await verify('CL_COM',view.summary.targetIds,labels);
  if(bins.join()!=='6,4,11,10,8,1,0,0,0,1,0,0,143')throw Error(bins.join());
  await drive('study',()=>{
    const q=s=>document.querySelector('.stat-view '+s);
    if(!q('[data-bin="6"]').disabled||q('[data-bin="12"]').parentNode.querySelector('input').value!=='#ffffff')throw Error('Zero count or unmatched color');
    q('[data-bin="12"]').click();
  },'map');
  await wait(async()=>(await state()).selectedCount===143);
  if(capture)await capture('match-map','[data-panel="CL_COM"]');
  const {view:b}=await call('geoda_view_open',{epoch,kind:'match22',fields:[],originIndicator:'field:zika_d',targetIndicator:'field:micro_code',originIds:[1]});
  const sparse=await read(b.id);
  const saved=await call('geoda_cluster_save',{epoch,id:b.id,field:'MATCH279',openMap:true});
  if(!saved.mapId)throw Error(JSON.stringify(saved));
  epoch=saved.epoch;
  const target=b.summary.targetIds;
  await verify('MATCH279',target,sparse);
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));

  await verify('CL_COM',view.summary.targetIds,labels);
  await verify('MATCH279',target,sparse);
  return {bins,target,restored:2};
}
module.exports={matchMaps};
