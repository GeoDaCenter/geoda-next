async function control(step){
  const q=s=>document.querySelector('[data-study=neighborMatch] '+s);
  async function wait(test){
    for(let i=0;i<240;i++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').textContent);
      if(test())return;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error('Neighbor Match '+step+' '+document.body.innerText.slice(-250));
  }
  await wait(()=>q('#compare84'));
  if(step==='selection'){
    const target=q('#compare84');
    if(target.value!=='cardinality'||q('#geary84'))throw Error('Unexpected default comparison');
    target.value='selection';
    target.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>q('[data-group84=both]')?.dataset.size==='2');
    q('[data-group84=only]').click();
    await wait(()=>document.querySelector('[data-study=neighborMatch]').dataset.count==='8');
    if(q('#geary84')||q('[data-group84=reference]').dataset.size!=='1')throw Error('Unstable reference');
  }else if(step==='inspect'){
    await wait(()=>q('[data-inspect84]'));
    q('[data-inspect84]').click();
    await wait(()=>q('[data-slot84]'));
    if(q('[data-geary84]')||q('#geary84'))throw Error('Inspector requires a separate statistic');
  }
  return true;
}
module.exports=async function reference(h,invoke){
  const check=(v,msg)=>{if(!v)throw Error(msg)};
  await h.load('ChicagoSDOH',791);
  const {epoch,revision}=await invoke('geoda_workspace_state',{});
  const {view:{id}}=await invoke('geoda_view_open',{epoch,kind:'neighborMatch',
    fields:['ChldPvt14','EP_CROWD','EP_UNINSUR'],neighborCount:6,epsg:3435});
  if(h.attached)await h.attached('neighborMatch');
  const read=opts=>invoke('geoda_neighbor_match',{epoch,id,...opts});
  const update=opts=>invoke('geoda_view_update',{epoch,id,...opts});
  const matches=await read({group:'matches'}),outside=await read({cardinality:0});
  const keys=[...matches.rows.slice(0,2),outside.rows[0]].map(r=>r.key);
  await invoke('geoda_selection',{epoch,revision,keys,mode:'replace'});
  await h.selected(3);
  await h.study(control,'selection');
  const picked=await h.selected(8);
  const both=await read({group:'both'}),only=await read({group:'referenceOnly'});
  check(only.rows[0].key===keys[2]&&both.matches===2&&both.rows.every(r=>r.inReference&&!r.selected),'Pinned selection');
  await h.capture('match-selection');
  const {view}=await update({matchPanel:'field',compareField:'ChldPvt14',matchOperator:'ge',matchValue:40});
  const {both:common,referenceOnly,matchOnly}=view.summary;
  check(common+referenceOnly===276&&common+matchOnly===10&&!view.options.matchKeys,'Field comparison');
  await h.capture('match-variable');
  await update({matchPanel:'cardinality',fields:['EP_CROWD'],distance:'manhattan',matchTransform:'raw'});
  const detail=await read({key:keys[0]});
  check(detail.geary===null&&detail.rows.every(r=>Number.isFinite(r.attributeDistance)),'Manhattan inspection');
  await h.study(control,'inspect');
  await h.capture('match-distances');
  await invoke('geoda_view_close',{epoch,id});
  return {picked,keys,common,referenceOnly,matchOnly,ranks:detail.rows.map(r=>r.overallRanks)};
};
