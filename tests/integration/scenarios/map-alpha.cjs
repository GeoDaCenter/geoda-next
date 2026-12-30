async function mapAlpha({call,toolbar,menu,drive,save,reopen}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Carjackings');
  const state=()=>call('geoda_map_state',{});
  const workspace=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<460;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  const initial=await state();
  const style=selectionAlpha=>call('geoda_map_legend',{selectionAlpha});
  if(initial.legend.selectionAlpha.join()!=='255,80')throw Error('Map defaults');
  for(const pair of [[-1,90],[256,0],[1],[1,0.5]]){
    let rejected=false;
    try{await style(pair)}catch{rejected=true}
    if(!rejected)throw Error('Invalid pair '+pair);
  }
  await style([153,51]);
  const read=pair=>wait(async()=>{
    const s=await state();
    return s.legend.selectionAlpha.join()===pair&&s;
  });
  await read('153,51');
  const {rows}=await call('geoda_table_read',{epoch,fields:['Beat'],limit:37});
  const keys=rows.map(row=>row.key);
  await call('geoda_selection',{epoch,revision:(await workspace()).revision,mode:'replace',keys});
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    await call('geoda_layer_settings',{epoch});
    await drive('layerSettings',()=>document.querySelector('#layer-styles').click(),'mapAlpha496');
  }
  const label=await drive('layers',async()=>{
    const q=s=>document.querySelector(s),tick=()=>new Promise(requestAnimationFrame);
    q('[data-legend-item]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await tick();
    q('.selection-transparency summary').click();await tick();
    const results=()=>Array.from(document.querySelectorAll('.selection-transparency output'),el=>el.value).join();
    if(results()!=='0.40,0.80')throw Error('Readout '+results());
    for(const [id,v] of [['map-selected-alpha',204],['map-unselected-alpha',0]]){
      const el=q('#'+id);
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,v);
      el.dispatchEvent(new Event('input',{bubbles:true}));await tick();
    }
    const text=q('.selection-transparency summary').innerText;
    if(results()!=='0.20,1.00')throw Error('Readout '+results());
    q('#legend-apply').click();
    return text;
  },'mapAlpha496');
  if(label!==(menu?'选区透明度':'Selection transparency'))throw Error(label);
  const next=await read('204,0');
  if(next.colors.join()!==initial.colors.join()||(await workspace()).selectedCount!==37)throw Error('Selection or colors');
  await toolbar(()=>window.dispatchEvent(new CustomEvent('geoda-map-options',{detail:'saveImage'})));
  const counts=await drive('image',async()=>{
    const q=s=>document.querySelector(s);
    for(let i=0;i<300&&!q('#map-image-art');i++)await new Promise(r=>setTimeout(r,25));
    const img=q('#map-image-art');
    await img.decode();
    const xml=decodeURIComponent(img.src.split(',').slice(1).join(','));
    const root=new DOMParser().parseFromString(xml,'image/svg+xml');
    const count=v=>root.querySelectorAll('circle[fill-opacity="'+v+'"][stroke-opacity="'+v+'"]').length;
    const result=[count(0.8),count(0)];
    q('#map-image-close').click();
    return result;
  },'mapAlpha496');
  if(counts.join()!=='37,1375')throw Error('SVG '+counts);
  await save(wait);
  await toolbar(()=>{
    document.querySelector('[data-tool=CLOSE]').click();
    document.querySelector('.close-workspace [value=close]').click();
  });
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  const restored=await read('204,0');
  if(restored.epoch===epoch||restored.colors.join()!==initial.colors.join())throw Error('Project');
  return {label,counts,restored:restored.legend.selectionAlpha};
}
module.exports={mapAlpha};
