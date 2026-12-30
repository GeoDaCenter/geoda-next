// Vol. 2 §6.3.4.2. Same controls on Web and desktop.
async function inspectElbowPlot(task){
  const root=()=>document.querySelector('[data-study="kmeans"]');
  const q=s=>root()?.querySelector(s);
  const all=s=>Array.from(root()?.querySelectorAll(s)||[]);
  const delay=()=>new Promise(resolve=>setTimeout(resolve,25));
  async function wait(test,label){
    for(let i=0;i<2800;i++){
      if(q('[role=alert]')?.textContent)throw Error(q('[role=alert]').textContent);
      if(test())return;
      await delay();
    }
    throw Error('K Means '+label+' '+root()?.innerText.slice(-170));
  }
  async function set(s,value){
    await wait(()=>q(s)?.matches(':enabled'),s);
    const el=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
    await delay();
    await wait(()=>q(s)?.value===value,s);
  }
  async function click(s){
    await wait(()=>q(s)?.matches(':enabled'),s);
    q(s).click();
    await delay();
  }
  if(task==='table'){
    await click('[data-partition-example]');
    await set('#model-k','8');
    await set('#model-seed','1');
    await click('input[aria-label="Elbow plot"]');
    await click('#model-run');
    await wait(()=>q('[data-gains135] summary'),'elbow table');
    q('[data-gains135] summary').click();
    await delay();
    const read=tr=>Array.from(tr.querySelectorAll('td')).slice(1).map(td=>td.textContent==='—'?null:+td.textContent);
    const table=all('[data-curve135]').map(read);
    const intervals=all('[data-interval135]').map(read);
    await set('[data-bound135="1"]','10');
    const adjusted=all('[data-interval135]').map(read);
    await click('[data-curve135="1"] button');
    const blocked=q('[data-apply135]').disabled;
    q('[data-gains135]').scrollIntoView({block:'start'});
    return {table,intervals,adjusted,blocked};
  }
  const k=Number(task.slice(1)),n={5:200,10:107,15:70,8:154}[k];
  const old=Number(q('#model-k').value);
  await set('select[aria-label="Inspect k"]',String(k));
  if(Number(q('#model-k').value)!==old)throw Error('Inspection changed the fit');
  await click('[data-apply135]');
  await wait(()=>+q('#model-k').value===k&&all('[data-label]').length===k&&
    q('[data-apply135]')?.disabled&&all('[data-curve135]').length===20,'new fit');
  await click('[data-label="1"]');
  const orange=()=>all('#model-chart [data-slot][stroke="#ff681d"]').length;
  await wait(()=>+root().dataset.count===n&&orange()===n,'map brush '+n);
  q('#model-chart').scrollIntoView({block:'center'});
  const meta=q('[data-partition-ratio]').dataset;
  return {n,old,k,orange:orange(),within:+meta.partitionWithin,ratio:+meta.partitionRatio};
}
async function visitElbowPlot(h){
  await h.load('ChicagoSDOH',791);
  await h.open('kmeans','Clusters');
  const result={passed:true,table:await h.study(inspectElbowPlot,'table')};
  await h.capture('evolution');
  for(const task of ['k5','k10','k15','k8']){
    const r=await h.study(inspectElbowPlot,task);
    r.keys=await h.selected(r.n);
    result[task]=r;
    if(task==='k15')await h.capture('refit');
  }
  return result;
}
module.exports={visitElbowPlot};
