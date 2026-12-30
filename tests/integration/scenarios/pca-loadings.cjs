async function inspectPcaLoadings(step,arg){
  const q=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s));
  const tick=()=>new Promise(resolve=>setTimeout(resolve,25));
  async function wait(check,label){
    for(let i=0;i<1200;i++){
      const error=q('[role=alert]')?.textContent;
      if(error)throw Error(step+' '+error);
      if(check())return;
      await tick();
    }
    throw Error(step+' '+label+' '+document.body.innerText.slice(-200));
  }
  async function set(s,value){
    await wait(()=>q(s)?.matches(':enabled'),s);
    const el=q(s);
    if(el.value===value)return;
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
    await tick();
    await wait(()=>q(s)?.value===value,s+' '+value);
  }
  async function click(s){
    await wait(()=>q(s)&&!q(s).disabled,s);
    q(s).click();await tick();
  }
  const pcs=['PC1','PC2','PC3','PC4'];
  const tail=async (kind)=>{
    const selector='[data-tail="'+kind+'"]';
    const n=+q(selector).dataset.size;
    await click(selector);
    await wait(()=>all('[data-scatter] [fill="#ff6313"]').length===n,'score selection');
    return n;
  };
  if(step==='above'){
    await wait(()=>q('[data-study-example]'),'textbook fields');
    q('[data-study-example]').click();
    await wait(()=>q('[data-variable]'),'selected fields');
    await wait(()=>all('[data-variable]').length===16,'SDOH');
    await click('.atool form button[type=submit]');
    await click('[data-loadings-panel] summary');
    await click('[data-use-kaiser]');
    await wait(()=>q('[data-loading-grid="4"]'),'Kaiser');
    const initialHighCount=+q('[data-tail=high]').dataset.size;
    await click('[data-loading-flip="3"]');
    await click('[data-loading-flip="1"]');
    const cells=all('[data-loading-cell]');
    const weights=cells.map(c=>+c.dataset.loading);
    const strong=()=>all('[data-loading-cell][data-highlight=true]').map(e=>e.dataset.loadingCell);
    const high=strong();
    const n=await tail('high');
    q('[data-loading-grid]').scrollIntoView({block:'start'});
    return {weights,high,n,n0:initialHighCount,variance:+q('[data-loading-grid]').dataset.variance};
  }
  if(step==='below'){
    await set('[data-loading-limit]','0.29');
    const relaxed=all('[data-loading-cell][data-highlight=true]').map(e=>e.dataset.loadingCell);
    await click('[data-loading-pc="3"]');
    const n=await tail('low');
    q('[data-loading-focus]').scrollIntoView({block:'center'});
    return {relaxed,n};
  }
  if(step==='save'){
    await click('[data-pca-save]');
    if(q('[data-use-signs]').checked)throw Error('worksheet reversal must be opt-in');
    await click('[data-use-signs]');
    q('[data-pca-apply]').click();
    return;
  }
  if(step==='saved'){
    await wait(()=>q('tbody[data-epoch]')?.closest('table').ariaBusy==='false'&&pcs.every(k=>q('[data-column="'+k+'"]')),'saved components');
    return pcs;
  }
  await set('[data-kmeans-setting=components]','0');
  if(!q('#model-x [data-clear-variables]').disabled)await click('#model-x [data-clear-variables]');
  for(const name of pcs)await click('#model-x [data-candidate][value="'+name+'"]');
  await wait(()=>all('#model-x [data-candidate]:checked').length===4,'loaded components');
  await set('#model-k','8');
  await set('#model-seed','1');
  await click('#model-run');
  await wait(()=>q('[data-partition-ratio]'),'K Means');
  return {ratio:+q('[data-partition-ratio]').dataset.partitionRatio,fields:all('#model-x [data-candidate]:checked').map(e=>e.value)};
}
async function visitPcaLoadings(h){
  await h.load('ChicagoSDOH',791);
  await h.open('pca','Clusters');
  const result={passed:true};
  for(const step of ['above','below']){
    const r=await h.study(inspectPcaLoadings,step);
    r.keys=await h.selected(r.n);
    await h.capture(step);
    result[step]=r;
  }
  await h.study(inspectPcaLoadings,'save');
  result.saved=await h.table(inspectPcaLoadings,'saved');
  await h.closeAfterSave();
  result.after=await h.selected(112);
  await h.open('kmeans','Clusters');
  result.kmeans=await h.study(inspectPcaLoadings,'kmeans');
  await h.close();
  return result;
}
module.exports={visitPcaLoadings};
