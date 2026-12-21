// A legend in the reference window must brush the same rows in its owner.
async function inspect({kind,action,n}){
  const root=()=>document.querySelector('[data-study="'+kind+'"]');
  const all=s=>[...root()?.querySelectorAll(s)||[]];
  for(let i=0;i<200;i++){
    const maps=all('[data-rate-map]');
    if(maps.length>1)throw Error('Expected one map per window');
    if(maps.length===1){
      if(action==='start'){
        const button=all('[data-compare64]')[0];
        if(button&&!button.disabled){button.click();return true}
      }else if(action==='select'){
        const button=all('[data-band64]:enabled')[0];
        if(button){button.click();return +button.dataset.count}
      }else{
        const selected=all('[data-rate-map] path[data-selected="true"]').map(p=>+p.dataset.slot);
        if(selected.length===n)return selected;
      }
    }
    await new Promise(r=>setTimeout(r,25));
  }
  throw Error(kind+' '+action+' '+document.body.innerText.slice(-220));
}
module.exports=async(h,invoke)=>{
  await h.load('Guerry',85);
  const state=()=>invoke('geoda_workspace_state',{});
  const {epoch}=await state();
  const attach=async kind=>{if(h.attached)await h.attached(kind)};
  const out={};
  for(const kind of ['eb','spatialrate']){
    const {view}=await invoke('geoda_view_open',{epoch,kind,fields:['COUNT','Crm_prs'],
      ...(kind==='eb'?{}:{referenceRate:'eb'})});
    if(kind==='eb'){
      await attach(kind);
      await h.study(inspect,{kind,action:'start'});
    }
    let peer;
    for(let i=0;i<120&&!peer;i++){
      peer=(await state()).windows.find(w=>w.sourceId===view.id&&w.ready&&w.role==='referenceRate');
      if(!peer)await new Promise(r=>setTimeout(r,40));
    }
    if(!peer||peer.id===view.id)throw Error(kind+' missing reference window');
    await attach('mapOutput');
    const n=await h.study(inspect,{kind:'mapOutput',action:'select'});
    await h.selected(n);
    const expected=await h.study(inspect,{kind:'mapOutput',action:'check',n});
    if(kind==='eb')await h.capture('rate-reference');
    await attach(kind);
    const actual=await h.study(inspect,{kind,action:'check',n});
    if(!n||JSON.stringify(expected)!==JSON.stringify(actual))throw Error('Selection lost');
    if(kind==='eb')await h.capture('rate-main');
    out[kind]=actual;
    await invoke('geoda_view_close',{id:view.id,epoch});
    // Closing the source detaches the reference for this session.
    const detached=(await state()).windows.find(w=>w.id===peer.id);
    if(!detached||detached.sourceId!==null)throw Error('Expected independent reference window');
    const {rows}=await invoke('geoda_analysis_rows',{epoch,id:peer.id});
    if(rows.length!==85||!rows.every(r=>Number.isFinite(r.value)))throw Error('Detached data unavailable');
    await invoke('geoda_view_close',{id:peer.id,epoch});
  }
  return out;
};
