// Repeated input positions, automatic zero and an explicit zero after project restore.
async function coincidentDensity({call,toolbar,menu,drive,save,reopen,capture}){
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<440;i++){const value=await f();if(value)return value;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  const fields=['District','Region'],positions=new Map(),counts=new Map();
  for(const offset of [0,200,400]){
    const {rows}=await call('geoda_table_read',{epoch,fields,offset,limit:200});
    for(const {key,values} of rows){
      const pair=JSON.stringify(values);
      positions.set(key,pair);
      counts.set(pair,(counts.get(pair)||0)+1);
    }
  }
  if(positions.size!==570||counts.size!==30)throw Error('Oaxaca positions '+positions.size+' '+counts.size);
  const check=async({id,summary:s,options:o},minPts,groups,noise)=>{
    if(s.radius!==0||s.bandwidth!==0||s.distanceUnits!=='fields'||s.border||s.noise!==noise||
       s.core!==570-noise||s.counts.length!==groups||o.radius!==(minPts===4?'':0))
      throw Error(JSON.stringify({s,o}).slice(0,480));
    const seen=new Set(),clusters=new Map();
    for(let offset=0;offset<570;offset+=100){
      const {rows}=await call('geoda_cluster_rows',{epoch,id,offset,limit:100});
      for(const {key,role,cluster,coreDistance} of rows){
        const pair=positions.get(key),ok=counts.get(pair)>=minPts;
        if(!pair||seen.has(key)||role!==(ok?'Core':'Noise')||!!cluster!==ok||(coreDistance===0)!==ok||
          (clusters.has(pair)&&clusters.get(pair)!==cluster))throw Error(JSON.stringify({key,pair,role,cluster,coreDistance}));
        seen.add(key);
        if(ok)clusters.set(pair,cluster);
      }
    }
    if(seen.size!==570||clusters.size!==groups||new Set(clusters.values()).size!==groups)throw Error('Wrong membership');
    return {groups,noise,rows:seen.size};
  };
  const {view}=await call('geoda_view_open',{epoch,kind:'dbscan30',fields,method:'dbscan',distance:'euclidean',
    transform:'raw',panel:'summary',minPts:4});
  const automatic=await check(view,4,30,0);
  const hint=await drive('study',async()=>{
    const q=()=>document.querySelector('.region21 [data-db-report] [data-distance-units="fields"] [data-zero-distance]');
    for(let i=0;i<300&&!q();i++)await new Promise(r=>setTimeout(r,20));
    return q()?.innerText;
  },'coincidentDensity516');
  if(!hint?.includes(menu?'完全相同':'identical'))throw Error('Hint '+hint);
  if(capture)await capture('coincident','[data-db-report] [data-zero-distance]');
  const {view:updated}=await call('geoda_view_update',{epoch,id:view.id,radius:0,minPts:10,panel:'map',roles:true});
  const manual=await check(updated,10,27,19);
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  const current=await wait(async()=>(await state()).windows.find(w=>w.kind==='dbscan30'&&w.ready&&w.id!==view.id));
  epoch=(await state()).epoch;
  const restored=await check(current,10,27,19);
  return {automatic,manual,restored,hint};
}
module.exports={coincidentDensity};
