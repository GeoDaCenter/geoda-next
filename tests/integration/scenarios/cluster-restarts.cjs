async function inspectClusterRestarts(task) {
  const median=task==='medians'||task==='medBound',split=task==='splitBound';
  const mode=split?'split':'fused',bound=task.endsWith('ound')?200000:0;
  const root=()=>document.querySelector('[data-study="'+(median?'kmedians':'kmeans')+'"]');
  const q=s=>root()?.querySelector(s),all=s=>Array.from(root()?.querySelectorAll(s)||[]);
  const tick=()=>new Promise(resolve=>setTimeout(resolve,25));
  async function wait(fn,label){
    for(let i=0;i<1100;i++){
      if(q('[role=alert]')?.textContent)throw Error(q('[role=alert]').textContent);
      if(fn())return;
      await tick();
    }
    throw Error(task+' · '+label+' '+root()?.innerText.slice(-150));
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
    await wait(()=>q(s)&&!q(s).disabled,s);
    q(s).click();
    await tick();
  }
  if(task==='random'||task==='medians'){
    await click('[data-partition-example]');
    if(!median){
      await set('#model-k','8');
      await set('[data-kmeans-setting="init"]','random');
    }
    await click('input[aria-label="Inspect initialization re-runs"]');
    if(q('#model-seed').value!=='1'||q('#model-k').value!=='8')throw Error('Chicago defaults');
  }else if(split){
    q('[data-random-arithmetic]').closest('details').querySelector('summary').click();
    await set('[data-random-arithmetic]','split');
  }else{
    await click('input[aria-label="Minimum Bound"]');
    await set('[data-kmeans-setting="bound"]','200000');
  }
  await click('#model-run');
  await wait(()=>q('[data-restarts="150"][data-random-mode="'+mode+'"][data-bound="'+bound+'"]'),task);
  const meta=q('[data-restarts]').dataset,fit=q('[data-partition-transform]').dataset;
  const read=()=>q('[data-inspected-restart]').dataset;
  const first=read();
  const counts=Array.from({length:8},()=>Array(8).fill(0));
  for(const el of all('[data-restart-cell]')){
    const [i,j]=el.dataset.restartCell.split('-').map(Number);
    counts[i][j]=+el.dataset.cellCount;
  }
  if(first.inspectedRestart!=='1'||counts.flat().reduce((a,b)=>a+b)!==791)throw Error('First restart matrix');
  const report={accepted:+meta.accepted,bestSeed:+meta.bestSeed,starts:all('[data-restart-point]').length,
    mode:meta.randomMode,bound:+meta.bound,within:+fit.partitionWithin,ratio:+fit.partitionRatio,
    firstCost:+first.cost,feasible:first.feasible==='true',split:+first.split,joined:+first.joined,counts};
  await click('[data-best-restart]');
  await wait(()=>read().inspectedRestart===meta.bestSeed,'winning restart');
  if(+read().split||+read().joined||all('[data-restart-cell]').length!==8)throw Error('Winner membership changed');
  report.cost=+read().cost;
  q('[data-restart-point="1"]').dispatchEvent(new MouseEvent('click',{bubbles:true}));
  await wait(()=>read().inspectedRestart==='1','inspect point');
  report.cluster={random:6,bound:4,splitBound:1,medians:6,medBound:6}[task];
  const cell='[data-restart-cell="0-'+(report.cluster-1)+'"]';
  await click(cell);
  report.selected=+q(cell).dataset.cellCount;
  await wait(()=>+q(cell).dataset.linked===report.selected,'linked observations');
  q('[data-inspected-restart]').scrollIntoView({block:'center'});
  return report;
}
async function visitClusterRestarts(h){
  await h.load('ChicagoSDOH',791);
  const result={passed:true};
  for(const [kind,tasks] of [['kmeans',['random','bound','splitBound']],['kmedians',['medians','medBound']]]){
    await h.open(kind,'Clusters');
    for(const task of tasks){
      const r=await h.study(inspectClusterRestarts,task);
      r.keys=await h.selected(r.selected);
      if(['random','bound','medians'].includes(task))await h.capture(task);
      result[task]=r;
    }
    await h.close();
  }
  return result;
}
module.exports={visitClusterRestarts};
