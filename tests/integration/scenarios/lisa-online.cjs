// Opt-in online exercise using only public Oaxaca data.
async function lisaOnline({call,toolbar,menu,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const {view}=await call('geoda_view_open',{epoch,kind:'lisa26',fields:['p_PHA10'],cluster:true,significance:true});
  let child;
  for(let i=0;i<180&&!child;i++){
    child=(await call('geoda_workspace_state',{})).windows.find(v=>v.sourceId===view.id&&v.ready);
    if(!child)await new Promise(r=>setTimeout(r,25));
  }
  const {id}=child,map='significance';
  const nav=(opts={})=>call('geoda_lisa_navigate',{epoch,id,map,...opts});
  const driveChild=fn=>drive('study',fn,'lisaOnline294');
  await driveChild(()=>{
    const originalFetch=window.fetch;
    window.styleCount=0;
    window.fetch=(url,...args)=>{
      if(String(url).startsWith('https://tiles.openfreemap.org/styles/'))window.styleCount++;
      return originalFetch(url,...args);
    };
  });
  const ready=()=>driveChild(async()=>{
    const q=s=>document.querySelector('[data-linked-lisa] '+s);
    for(let i=0;i<850;i++){
      const status=q('[data-window-tiles]');
      if(status?.dataset.windowTiles==='fallback')throw Error('Network: '+status.title);
      if(status?.dataset.windowTiles==='ready'&&q('[data-lisa-background=online] image')&&status.innerText.includes('OpenStreetMap'))return window.styleCount;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error('No local online frame: '+q('[data-window-tiles]')?.outerHTML);
  });
  const theme={basemap:'positron',online:true};
  await nav({...theme,transparency:55});
  const first=await ready();
  await nav({...theme,transparency:40});
  const opacity=await ready();
  await driveChild(()=>document.querySelector('[data-linked-lisa] [data-cart-tool=refresh]').click());
  const refreshed=await ready();
  const png=await call('geoda_lisa_map',{epoch,id,map,output:'png'});
  if(first!==1||opacity!==first||refreshed!==2||!png.attribution?.includes('OpenStreetMap contributors')||png.background!=='online'||png.style.transparency!==40||png.base64.length<50000)
    throw Error(JSON.stringify([first,opacity,refreshed,png.background,png.style]));
  if(capture)await capture('online','[data-linked-lisa]');
  return {first,opacity,refreshed,background:png.background,size:png.base64.length};
}
module.exports={lisaOnline};
