async function transparencyProfile({call,toolbar,menu,menuItems,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Ceara');
  if(menuItems)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<430;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  const alpha=async()=>(await call('geoda_map_state',{})).legend.selectionAlpha.join();
  const {view}=await call('geoda_view_open',{epoch,kind:'mapView',fields:['housing'],style:'geoquantile',k:5});
  const id=view.id,patch=options=>call('geoda_view_update',{epoch,id,...options});
  const legend=options=>call('geoda_map_legend',options);
  const {rows}=await call('geoda_table_read',{epoch,fields:['housing'],limit:7});
  await call('geoda_selection',{epoch,revision:(await state()).revision,keys:rows.map(r=>r.key),mode:'replace'});
  if(await alpha()!=='255,80')throw Error('Expected profile defaults');
  const check=async(a,b)=>{
    const v=await wait(async()=>(await state()).windows.find(w=>w.ready&&w.id===id));
    const image=atob((await call('geoda_plot_image',{epoch,id,format:'svg'})).base64);
    const paths=Array.from(image.matchAll(/<path [^>]*data-slot="\d+"[^>]*>/g),m=>m[0]);
    const hits=paths.filter(p=>p.includes('data-selected="true"'));
    if(hits.length!==7||paths.length!==184||paths.some(p=>!p.includes(' opacity="'+(p.includes('data-selected="true"')?a:b)/255+'"')))
      throw Error('SVG opacity '+JSON.stringify([hits.length,paths.length,paths[0]?.slice(-250),a,b]));
    return v.options.appearance?.selectionAlpha;
  };
  await menu('File','preferences');
  const label=await drive('study',async()=>{
    const q=s=>document.querySelector(s),tick=()=>new Promise(requestAnimationFrame);
    const inputs=Array.from(document.querySelectorAll('.profile-transparency input'));
    const values=()=>inputs.map(el=>el.getAttribute('aria-valuetext')).join();
    if(values()!=='0.00,0.69')throw Error(values());
    for(const [i,input] of inputs.entries()){
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,i?'51':'204');
      input.dispatchEvent(new Event('input',{bubbles:true}));await tick();
    }
    if(values()!=='0.20,0.80')throw Error(values());
    q('#pref-apply').click();await tick();
    if(!q('.pref128 [role=status]'))throw Error('Apply');
    return q('.profile-transparency legend').innerText;
  },'transparencyProfile507');
  if(label!==(menuItems?'地图选区透明度':'Map selection transparency'))throw Error(label);
  await wait(async()=>await alpha()==='204,51');
  if(capture)await capture('profile','.profile-transparency');
  await drive('study',async()=>{
    const q=s=>document.querySelector(s);
    q('#pref-defaults').click();await new Promise(requestAnimationFrame);
    if(q('#pref-map-unselected-alpha').value!=='80')throw Error('Reset draft');
    q('.pref128 footer button:nth-child(2)').click();
  },'transparencyProfile507:close');
  if(await check(204,51)||await alpha()!=='204,51')throw Error('Inherited profile written to project or cancel ignored');
  await patch({selectionAlpha:[153,102]});
  await legend({selectionAlpha:[153,102]});
  if((await check(153,102))?.join()!=='153,102'||await alpha()!=='153,102')throw Error('Project overrides');
  await patch({useProfileAlpha:true});
  await legend({useProfileAlpha:true});
  if(await check(204,51)||await alpha()!=='204,51')throw Error('Failed to restore profile');
  return {label,selected:7,profile:await alpha()};
}
module.exports={transparencyProfile};
