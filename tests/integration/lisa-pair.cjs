// Chapter 17. Use the saved sample, then change statistics from the same
// workspace via MCP/WebMCP. Compare actual keyed results, not just totals.
async function controls(step){
  const q=s=>document.querySelector((step==='directions'?'[data-study="localBi"] ':'[data-study="lisa26"] ')+s);
  const wait=async fn=>{
    for(let i=0;i<(step==='sample'?240:2200);i++){
      const issue=q('[role=alert]');
      if(issue)throw Error(issue.innerText);
      if(fn())return;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error(step+' timed out waiting for '+fn+' '+document.body.innerText.slice(-350));
  };
  if(step==='sample'){
    await wait(()=>q('[data-lisa-map="significance"]')&&q('[data-overlap="both"]'));
    const visible=s=>!!q(s)?.getClientRects().length;
    if(visible('[data-overlap="left"]')||visible('#lisa46-cross')||visible('.lm-pair .actions button'))
      throw Error('Comparison tools should start collapsed');
    q('#lisa-overlap').click();
    await wait(()=>visible('[data-overlap="left"]'));
    q('[data-overlap="left"]').click();
    await wait(()=>q('[data-marked=true]'));
    return +q('[data-overlap="left"] strong').textContent;
  }
  if(step==='inspect'){
    q('#lisa26-options').click();
    await wait(()=>q('#lisa-compare-menu').getClientRects().length);
    q('#lisa-compare-menu').click();
    await wait(()=>q('#lisa46-cross').getClientRects().length);
    q('#lisa46-cross').click();
    await wait(()=>q('[data-cross="0-1"]'));
    q('[data-cross="0-1"]').click();
    await wait(()=>q('.lisa46 details'));
    q('.lisa46 summary').click();
    await wait(()=>q('.pair-rows tbody tr'));
    return [...document.querySelectorAll('.pair-rows tbody tr')].map(tr=>tr.cells[0].textContent);
  }
  if(['getis','rates','directions'].includes(step)){
    await wait(()=>q('[data-overlap="both"]'));
    const input=q('#lisa26-permutations');
    input.value='99999';
    input.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>!q('.lm-pair')&&q('#lisa26-permutations').value==='99999');
    q('#lisa26-run').click();
    await wait(()=>q('[data-lisa-cluster="3"]')&&q('[data-overlap="both"]'));
    if(step==='rates'||step==='directions')return true;
    q('[data-lisa-cluster="3"]').click();
    await wait(()=>document.querySelectorAll('[data-study=lisa26] .lm-pair-map path[data-marked=true]').length===12&&
      q('[data-lisa-cluster="3"]').dataset.selected==='12');
    return true;
  }
  q('#lisa26-options').click();
  await wait(()=>q('#lisa-export-menu').getClientRects().length);
  q('#lisa-export-menu').click();
  await wait(()=>q('.lm-pair .actions button').getClientRects().length);
  q('.lm-pair .actions button').click();
  await wait(()=>q('#lisa26-commit'));
  const names=[...document.querySelectorAll('.lisa-save input[type=text]')].map(el=>el.value);
  q('#lisa26-commit').click();
  return names;
}
async function pairedExercise(h,invoke){
  const check=(ok,text)=>{if(!ok)throw Error(text)};
  await h.load('compare-moran',570);
  // Wait for the second native window to finish opening. Its focus change
  // would otherwise dismiss an already-open menu in the main window.
  if(h.attached){
    await h.attached('mapOutput');
    await h.attached('lisa26');
  }
  const n=await h.study(controls,'sample');
  const keys=await h.selected(n);
  const {epoch,windows}=await invoke('geoda_workspace_state',{});
  const {id,summary}=windows.find(w=>w.kind==='lisa26');
  const read=opts=>invoke('geoda_lisa_map',{epoch,id,map:'comparison',output:'rows',...opts});
  const left=await read({overlap:'left'});
  check(left.matches===summary.comparison.overlap.left&&left.rows.every(r=>r.selected&&r.left.p<=.05&&r.right.p>.05)
    &&left.rows.map(r=>r.key).sort().join()===keys.join(),'Significance overlap');
  await h.capture('median-significance');
  await invoke('geoda_view_update',{id,epoch,compareKind:'gearyLocal',compareMap:'cluster'});
  const geary=await read({rightCategory:4});
  check(geary.right.kind==='gearyLocal'&&geary.rows.every(r=>r.right.category===4),'Geary negatives');
  await invoke('geoda_view_update',{id,epoch,compareKind:'getisStar',compareStandard:true});
  await h.study(controls,'getis');
  if(h.attached)await h.attached('mapOutput');
  await h.study(async()=>{
    for(let i=0;i<160;i++){
      const second=document.querySelector('[data-study=mapOutput] .lm-pair-map');
      if(second?.querySelectorAll('path[data-marked=true]').length===12)return true;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error('Linked Getis map did not highlight all 12 sites');
  });
  if(h.attached)await h.attached('lisa26');
  const selected=await h.selected(12);
  await h.capture('getis-outliers');
  const lo=await read({category:3,rightCategory:1});
  const hi=await read({category:4,rightCategory:2});
  check(lo.matches===12&&hi.matches===15&&lo.permutations===99999&&lo.rows.every(r=>r.selected)
    &&lo.rows.map(r=>r.key).sort().join()===selected.join(),'Figures 17.27 and 17.28');
  const image=await read({output:'png'});
  check(image.png&&image.width===3200&&image.height===976,'Two-map PNG');
  const fields=await h.study(controls,'save');
  check(fields.length===6&&new Set(fields).size===6,'Expected six distinct fields');
  await h.table(async names=>{
    for(let i=0;i<500;i++){
      if(names.every(f=>document.querySelector('[data-column="'+f+'"]')))return true;
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error('Saved comparison columns unavailable '+names);
  },fields);
  const saved=await invoke('geoda_workspace_state',{});
  const original=lo.rows[0];
  const {rows}=await invoke('geoda_table_read',{epoch:saved.epoch,key:original.key,fields});
  const expected=[original.left,original.right].flatMap(v=>[v.local,v.cluster,v.p]);
  check(expected.every((x,i)=>Math.abs(rows[0].values[i]-x)<1e-11),'Saved statistics mismatch');
  return {passed:true,overlap:left.overlap,leftOnly:keys,gearyNegative:geary.rows.map(r=>r.key),
    giStar:lo.counts,lowHigh:selected,highLow:hi.rows.map(r=>r.key),fields,image:[image.width,image.height]};
}
async function ratesExercise(h,invoke){
  const check=(ok,text)=>{if(!ok)throw Error(text)};
  await h.load('compare-rates',570);
  if(h.attached)await h.attached('lisa26');
  await h.study(controls,'rates');
  await h.capture('compare-rates');
  const state=await invoke('geoda_workspace_state',{});
  const {epoch}=state,id=state.windows.find(w=>w.kind==='lisa26').id;
  const read=opts=>invoke('geoda_lisa_map',{epoch,id,map:'comparison',output:'rows',...opts});
  const gained=await read({category:0,rightCategory:1});
  const lost=await read({category:1,rightCategory:0});
  check(gained.matches===4&&lost.matches===1&&gained.counts[1][1]===46,'Raw vs EB High-High');
  const inspected=await h.study(controls,'inspect');
  const selected=await h.selected(4);
  check(inspected.sort().join()===selected.join()&&gained.rows.map(r=>r.key).sort().join()===selected.join(),'Inspector row keys');
  const changed=[];
  for(const {key,left,right} of [...gained.rows,...lost.rows]){
    const saved=await invoke('geoda_table_read',{epoch,key,fields:['p_DIS20','DIS20','PTOT20']});
    check([left.inputs[0],...right.inputs].every((v,i)=>v===saved.rows[0].values[i])&&
      [right.derived,right.z,right.lag].every(Number.isFinite),'EB source values '+key);
    changed.push({key,base:right.inputs[1],left:left.cluster,right:right.cluster,
      adjusted:+right.derived.toPrecision(9),z:+right.z.toPrecision(9),lag:+right.lag.toPrecision(9)});
  }
  await invoke('geoda_view_close',{epoch,id});
  const {view}=await invoke('geoda_view_open',{epoch,kind:'lisa26',fields:['p_PHA10'],compareKind:'diffLocal',
    compareField:'p_PHA20',compareSecond:'p_PHA10'});
  const delta=await read({id:view.id});
  check(delta.rows.length===100&&delta.rows.every(({left,right})=>right.inputs[1]===left.inputs[0]&&
    Math.abs(right.derived-(right.inputs[0]-right.inputs[1]))<1e-12),'Incorrect difference direction');
  await invoke('geoda_view_close',{epoch,id:view.id});
  return {passed:true,counts:gained.counts,changed,difference:delta.right.fields,rowsChecked:delta.rows.length};
}
async function directionsExercise(h,invoke){
  const check=(ok,text)=>{if(!ok)throw Error(text)};
  await h.load('ChicagoSDOH',791);
  const {epoch}=await invoke('geoda_workspace_state',{});
  const fields=['ChldPvt14','EP_CROWD'];
  const {view}=await invoke('geoda_view_open',{epoch,kind:'localBi',fields,compareKind:'reverse',
    weights:'@knn',neighborCount:6,metric:'euclidean',epsg:3435,threshold:.01});
  const {id}=view;
  if(h.attached)await h.attached('localBi');
  await h.study(controls,'directions');
  await h.capture('bivariate-moran');
  const read=opts=>invoke('geoda_lisa_map',{epoch,id,map:'comparison',output:'rows',...opts});
  const a=await read({category:3}),b=await read({rightCategory:3});
  check(a.left.fields.join()===fields.join()&&a.right.fields.join()===fields.slice().reverse().join(),'Direction labels');
  check(a.left.cutoff===.01&&a.right.cutoff===.01&&a.permutations===99999,'Wrong significance settings');
  const left=a.left.legend.map(c=>c.n),right=a.right.legend.map(c=>c.n);
  check(left.join()==='609,58,95,15,14'&&right.join()==='560,72,119,38,2','Figure 18.5 '+left+' vs '+right);
  check(a.counts[1][1]===15&&a.counts[2][2]===74,'Common HH/LL');
  check([...a.rows,...b.rows].every(r=>r.left.inputs[0]===r.right.inputs[1]&&r.left.inputs[1]===r.right.inputs[0]),'Unmatched observations');
  const png=await read({output:'png'});
  check(png.png&&png.width===3200,'Bivariate export');
  await invoke('geoda_view_close',{epoch,id});
  return {passed:true,left,right,counts:a.counts,forward:a.rows.map(row=>row.key),reverse:b.rows.map(row=>row.key)};
}
module.exports={pairedExercise,ratesExercise,directionsExercise};
