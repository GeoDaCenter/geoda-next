// Explicit network test on a public sample. Never enable this as part of offline runs.
async function refreshMap({call,toolbar,menu}){
  await require('./classic-menus.cjs').sample(toolbar,call,'Carjackings');
  const map=()=>call('geoda_map_state',{});
  const wait=async f=>{
    for(let i=0;i<850;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error('No frame: '+JSON.stringify(await toolbar(()=>document.querySelector('[data-online-map]')?.outerHTML)));
  };
  await toolbar(()=>{
    const originalFetch=window.fetch;
    window.styleRequests=0;
    window.fetch=(url,...args)=>{
      if(String(url).startsWith('https://tiles.openfreemap.org/styles/'))window.styleRequests++;
      return originalFetch(url,...args);
    };
  });
  const ready=async n=>{
    const count=await wait(async()=>Promise.resolve(toolbar(()=>{
      const el=document.querySelector('[data-online-map]');
      if(el?.dataset.onlineMap==='fallback')throw Error('Network: '+el.title);
      return el?.dataset.onlineMap==='ready'&&window.styleRequests;
    })).then(v=>v>=n&&v));
    await wait(async()=> (await map()).tiles==='ready');
    return count;
  };
  await call('geoda_map_view',{camera:[.5,.5,1.5]});
  await call('geoda_map_basemap',{source:'positron',online:true});
  const first=await ready(1);
  await call('geoda_map_transparency',{percent:40});
  await toolbar(()=>new Promise(resolve=>setTimeout(resolve,450)));
  if((await map()).tiles!=='ready'||await toolbar(()=>window.styleRequests)!==first)throw Error('Overlay edit reloaded tiles');
  if(menu)await call('geoda_map_refresh',{});
  else await toolbar(()=>document.querySelector('#layer-refresh').click());
  const next=await ready(first+1);
  const {camera,basemap,tiles}=await map();
  if(next!==first+1||camera.join()!=='0.5,0.5,1.5'||basemap.transparency!==40)throw Error('Refresh changed settings');
  return {first,next,camera,basemap,tiles};
}
module.exports={refreshMap};
