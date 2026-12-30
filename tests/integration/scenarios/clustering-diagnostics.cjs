// Chapter 7.3 and 8.3–8.5. Inspect exact teaching matrices next to fitted results.
async function inspectClusteringDiagnostics(task){
  const kind=['pam','lab','build'].includes(task)?'pam':'spectral';
  const root=()=>document.querySelector('[data-study="'+kind+'"]');
  const q=s=>root()?.querySelector(s);
  const all=s=>Array.from(root()?.querySelectorAll(s)||[]);
  const tick=()=>new Promise(resolve=>setTimeout(resolve,25));
  async function wait(test,label){
    for(let i=0;i<600;i++){
      if(q('[role=alert]')?.textContent)throw Error(q('[role=alert]').textContent);
      if(test())return;
      await tick();
    }
    throw Error(task+' '+label+' '+root()?.innerText.slice(-225));
  }
  async function set(s,value){
    await wait(()=>q(s)?.matches(':enabled'),s);
    const el=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
    await tick();
    await wait(()=>q(s)?.value===value,s);
  }
  async function click(s){
    await wait(()=>q(s)?.matches(':enabled'),s);
    q(s).click();
    await tick();
  }
  const linked=n=>wait(()=>+root().dataset.count===n&&all('[data-regions] [data-selected="true"]').length===n,'linked '+n);
  const run=()=>click('form button[type=submit]');
  if(task==='pam'){
    await set('[data-sample-method]','classic');
    await set('[data-setting=k]','2');
    await set('[data-setting=transform]','raw');
    await set('[data-setting=distance]','manhattan');
    if(!q('[data-clear-variables]').disabled)await click('[data-clear-variables]');
    await click('[data-candidate][value=X]');
    await click('[data-candidate][value=Y]');
    await click('[data-pam-id="4"]');
    await click('[data-pam-id="7"]');
    await run();
    const costs=()=>all('[data-swap-cost]').map(e=>+e.dataset.swapCost);
    await wait(()=>costs().join()==='20,14,13,12','best swaps');
    const automatic=costs();
    await click('[data-apply-swap="4-3"]');
    await wait(()=>costs().join()==='20,15,13,12','choice');
    const sums=all('[data-pam-sum]').map(el=>+el.dataset.pamSum);
    const centers=[];
    for(let i=0;i<4;i++){
      await click('[data-swap-index="'+i+'"]');
      centers.push(q('[data-swap-centers]').dataset.swapCenters.replaceAll(' ',''));
    }
    await click('[data-swap-centers]');
    await linked(2);
    q('[data-pam-trace]').scrollIntoView({block:'center'});
    return {automatic,book:costs(),sums,centers};
  }
  if(kind==='pam'){
    await set('select[aria-label="Initialization Method"]',task);
    await run();
    await wait(()=>all('[data-medoid-slot]').length===8,'representatives');
    const medoids=all('[data-medoid-slot]').map(el=>+el.dataset.medoidSlot);
    const cost=+q('[data-metric=cost]').title;
    await click('[data-group="8"]');
    await linked(8);
    return {medoids,cost};
  }
  await set('[data-graph-focus]','0');
  const gaussian=task.startsWith('sigma');
  await set('[data-setting=affinity]',gaussian?'gaussian':task==='mutual3'?'mutual':'knn');
  if(gaussian)await set('[data-setting=sigma]',task.slice(5));
  else await set('[data-setting=neighbors]',task.slice(-1));
  await run();
  await wait(()=>q('[data-inspect-degree]')&&q('[data-spectral-ratio]'),'graph');
  const degree=+q('[data-inspect-degree]').dataset.inspectDegree;
  const matrix=all('[data-graph-slot]').map(el=>[+el.dataset.graphSlot,+el.dataset.weight,+el.dataset.l,+el.dataset.normal]);
  if(!gaussian){
    await click('[data-inspect-select]');
    await linked(matrix.length);
  }
  q('[data-graph-row]').scrollIntoView({block:'center'});
  return {degree,matrix,ratio:+q('[data-spectral-ratio]').textContent};
}
async function visitClusteringDiagnostics(h){
  await h.load('SevenPoints',7);
  await h.open('pam','Clusters');
  const pam=await h.study(inspectClusteringDiagnostics,'pam');
  pam.keys=await h.selected(2);
  await h.capture('pam-steps');
  await h.close();
  const starts={},graphs={};
  await h.load('ChicagoSDOH',791);
  await h.open('pam','Clusters');
  for(const init of ['lab','build']){
    starts[init]=await h.study(inspectClusteringDiagnostics,init);
    starts[init].keys=await h.selected(8);
  }
  await h.capture('initialization');
  await h.close();
  await h.load('Spirals',300);
  await h.open('spectral','Clusters');
  for(const name of ['knn3','mutual3','knn6','sigma0.707107','sigma0.08']){
    const g=await h.study(inspectClusteringDiagnostics,name);
    if(!name.startsWith('sigma'))g.keys=await h.selected(g.matrix.length);
    if(name==='knn3'||name==='sigma0.08')await h.capture(name==='knn3'?'adjacency':'gaussian');
    graphs[name]=g;
  }
  await h.close();
  return {passed:true,pam,starts,graphs};
}
module.exports={visitClusteringDiagnostics};
