async function lisaBase({call,toolbar,menu,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const {view}=await call('geoda_view_open',{epoch,kind:'lisa26',fields:['p_PHA10'],cluster:true,significance:true});
  let child;
  for(let i=0;i<160&&!child;i++){
    child=(await call('geoda_workspace_state',{})).windows.find(v=>v.sourceId===view.id&&v.ready);
    if(!child)await new Promise(r=>setTimeout(r,25));
  }
  const {id}=child,map='significance';
  const nav=(opts={})=>call('geoda_lisa_navigate',{epoch,id,map,...opts});
  const png=()=>call('geoda_lisa_map',{epoch,id,map,output:'png'});
  const original=await png();
  if(await nav({basemap:'dark'}).then(()=>true,()=>false))throw Error('online consent');
  const title=await drive('study',async()=>{
    const q=s=>document.querySelector(s),button=q('[data-linked-lisa] [data-lisa-basemap]');
    const wait=async f=>{for(let i=0;i<320;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('[data-linked-lisa]')?.innerText.slice(0,290))};
    const shape=q('[data-linked-lisa] [data-slot]');
    button.click();
    await wait(()=>q('#base36[open]'));
    const title=q('#base36-title').textContent;
    q('#base36 button[type=button][data-tile-style=dark]').click();
    await wait(()=>q('#base36-source').value==='dark');
    q('#base36 footer button[type=button]').click();
    await wait(()=>!q('#base36'));
    if(!shape.isConnected||q('[data-window-tiles]')||button.getAttribute('aria-pressed')==='true')throw Error('Cancel');
    button.click();
    await wait(()=>q('#base36[open]'));
    const select=q('#base36-source');
    select.value='atlas';select.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>!q('#base36-slider').disabled);
    q('#base36-apply').click();
    await wait(()=>q('[data-linked-lisa] [data-local-base]'));
    if(!shape.isConnected||Math.abs(+shape.getAttribute('opacity')-.31)>1e-8||q('#base36'))throw Error('foreground '+shape.getAttribute('opacity'));
    return title;
  },'lisaBase293');
  const atlas=await png();
  if(atlas.base64===original.base64||atlas.background!=='offline'||atlas.style.basemap!=='atlas'||atlas.style.transparency!==69)throw Error('Offline');
  if(capture)await capture('atlas','[data-linked-lisa]');
  const changed=await nav({basemap:'earth',monochrome:true,transparency:27,rivers:false,camera:[.48,.51,2]});
  if(changed.background!=='offline'||changed.style.transparency!==27||!changed.style.monochrome||changed.style.rivers)throw Error(JSON.stringify(changed));
  const cluster=await nav({map:'cluster',id:view.id});
  if(cluster.style.basemap!=='none')throw Error('global leak');
  await drive('study',async()=>{
    const q=s=>document.querySelector(s);
    const prior=Object.getOwnPropertyDescriptor(navigator,'onLine');
    Object.defineProperty(navigator,'onLine',{value:false,configurable:true});
    const wait=async f=>{for(let i=0;i<400;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f)+' '+q('[data-linked-lisa]')?.innerText.slice(0,390)+' '+q('[data-window-tiles]')?.outerHTML.slice(0,220))};
    try{
      q('[data-linked-lisa] [data-lisa-basemap]').click();
      await wait(()=>q('#base36[open]'));
      q('[data-tile-style=liberty]').click();
      await wait(()=>q('#base36-source').value==='liberty');
      q('#base36-apply').click();
      await wait(()=>q('[data-window-tiles=fallback]')&&q('[data-linked-lisa] [data-local-base]'));
    }finally{if(prior)Object.defineProperty(navigator,'onLine',prior);else delete navigator.onLine}
  },'lisaBase293');
  const fallback=await nav();
  const restored=await nav({basemap:'none',camera:[.5,.5,1]});
  if(fallback.style.basemap!=='liberty'||fallback.background!=='offline'||restored.background!=='none'||(await png()).base64!==original.base64)throw Error('restore');
  return {title,atlas:atlas.style,isolated:cluster.background,fallback:fallback.background,reset:restored.background};
}
module.exports={lisaBase};
