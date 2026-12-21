// Vol I Fig. 5.8. Each of the three maps must own a separate window.
async function source(field){
  const q=s=>document.querySelector('[data-study=colocation] '+s);
  const wait=async test=>{
    for(let i=0;i<210;i++){
      if(test())return;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error(field+' '+document.querySelector('[data-study=colocation]')?.innerText.slice(0,360));
  };
  if(field==='select'){
    q('[data-co-key="1"]').click();
    await wait(()=>q('[data-co-key="1"]').dataset.active==='17');
    return;
  }
  q('[data-lisa-trigger]').click();
  const button=()=>q('.lisa-actions:not([hidden]) button[data-co-source="'+field+'"]');
  await wait(button);
  if(!button().closest('details').open)button().closest('details').querySelector('summary').click();
  await wait(()=>button()?.getClientRects().length);
  button().click();
  await wait(()=>!q('.lisa-actions:not([hidden])'));
}
async function selectedInSource(){
  const root=document.querySelector('[data-study=mapView]');
  for(let i=0;i<180;i++){
    const active=Array.from(root.querySelectorAll('svg[data-panel] [data-selected=true]'));
    if(active.length===17&&active.every(a=>a.dataset.class==='1'))return active.length;
    await new Promise(r=>setTimeout(r,25));
  }
  throw Error('The source map did not receive the 17 selected positives');
}
module.exports=async(h,invoke)=>{
  await h.load('Ceara',184);
  const state=()=>invoke('geoda_workspace_state',{});
  const {epoch}=await state();
  const fields=['zika_d','mic_d'];
  await invoke('geoda_view_open',{epoch,kind:'colocation',fields});
  if(h.attached)await h.attached('colocation');
  await h.capture('co-legend');
  for(const field of fields)await h.study(source,field);
  for(let i=0;i<120;i++){
    const s=await state();
    const maps=s.windows.filter(w=>w.ready&&w.kind==='mapView');
    if(maps.length===2){
      if(new Set(s.windows.map(w=>w.id)).size!==3)throw Error('Expected three independent windows');
      const counts=fields.map(field=>{
        const v=maps.find(w=>w.fields[0]===field);
        const legend=v?.summary?.maps[0];
        if(v?.options.style!=='unique'||legend?.labels.join()!=='0,1')throw Error(JSON.stringify(v));
        return legend.counts;
      });
      if(JSON.stringify(counts)!=='[[152,32],[130,54]]')throw Error('Source counts '+JSON.stringify(counts));
      await h.study(source,'select');
      if(h.attached)await h.attached('mapView');
      const linked=await h.study(selectedInSource);
      await h.capture('co-source');
      return {counts,linked};
    }
    await new Promise(r=>setTimeout(r,35));
  }
  throw Error('Missing map '+JSON.stringify((await state()).windows).slice(0,800));
};
