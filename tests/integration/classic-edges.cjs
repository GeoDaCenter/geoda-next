// Vol I Fig. 20.18. Check the independent C++ labels, not only the legend.
const reference=require('../reference/density30-classic.json');
async function inspect(step){
  const root=()=>document.querySelector('[data-study=hdbscan30]');
  const q=s=>root()?.querySelector(s);
  const wait=async test=>{
    for(let i=0;i<260;i++){
      if(test())return;
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error(step+' '+root()?.innerText.slice(0,300));
  };
  await wait(()=>q('[data-density-summary]'));
  if(step==='toggle'){
    q('[data-plane]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:202,clientY:121}));
    await wait(()=>q('.lisa-actions:not([hidden]) [data-classic-edges]'));
    q('[data-classic-edges]').click();
  }
  await wait(()=>q('[data-tie-order=classic]')&&q('[data-plane]'));
  if(root().querySelectorAll('.d30-maps section').length!==1)throw Error('Expected one map');
  const plane=q('[data-plane]');
  plane.scrollIntoView({block:'center'});
  const labels=Array.from(plane.querySelectorAll('[data-slot]'),p=>+p.dataset.cluster);
  if(step==='select')q('[data-density-group="5"]').click();
  if(step==='locations'){
    q('[data-lisa-trigger]').click();
    await wait(()=>q('.lisa-actions:not([hidden]) [data-density-space]'));
    q('[data-density-space]').click();
    await wait(()=>!q('[data-plane]')&&q('[data-regions]'));
    return Array.from(q('[data-regions]').querySelectorAll('[data-selected="true"]'),e=>+e.dataset.slot);
  }
  return labels;
}
module.exports=async(h,invoke)=>{
  await h.load('ItalyBanks',261);
  const state=()=>invoke('geoda_workspace_state',{});
  const {epoch}=await state();
  const {view}=await invoke('geoda_view_open',{epoch,kind:'hdbscan30',fields:['XKM','YKM'],
    transform:'raw',minSize:10,minPts:10});
  if(view.summary.noise!==78)throw Error('Default convention changed');
  if(h.attached)await h.attached('hdbscan30');
  const same=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error('Mismatch '+JSON.stringify(a).slice(0,130))};
  same(await h.study(inspect,'toggle'),reference.labels);
  const args={epoch,id:view.id};
  const saved=(await state()).windows.find(w=>w.id===view.id);
  same(saved.options.tieOrder,'classic');
  same(saved.summary.counts,reference.metrics.sizes);
  await h.capture('classic-italy');
  await h.study(inspect,'select');
  const selected=await h.selected(19);
  same(await h.study(inspect,'locations'),reference.labels.flatMap((g,i)=>g===5?[i]:[]));
  await invoke('geoda_view_close',args);
  const {view:reopened}=await invoke('geoda_view_open',{epoch,kind:'hdbscan30',fields:['COORD_X','COORD_Y'],
    transform:'raw',minSize:10,minPts:10,tieOrder:'classic'});
  const rows=[];
  for(const offset of [0,100,200])rows.push(...(await invoke('geoda_cluster_rows',{epoch,id:reopened.id,offset})).rows);
  same(rows.map(r=>r.cluster),reference.labels);
  if(!rows.every(r=>[r.coreDistance,r.membership,r.outlier].every(Number.isFinite)))throw Error('Missing HDBSCAN measures');
  same(rows.filter(r=>r.cluster===5).map(r=>r.key).sort(),selected.slice().sort());
  const current=await invoke('geoda_view_update',{epoch,id:reopened.id,tieOrder:'current'});
  same(current.view.summary.noise,78);
  return {selected,counts:saved.summary.counts,noise:saved.summary.noise,fit:+saved.summary.fit.toFixed(9)};
};
