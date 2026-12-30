// II §§4.3 and 4.5. Fixed layout, then refit with the alternative settings.
async function exerciseTsneForces(task){
  const root=()=>document.querySelector('[data-study="tsne"]');
  const q=s=>root()?.querySelector(s);
  const all=s=>Array.from(root()?.querySelectorAll(s)||[]);
  const tick=()=>new Promise(resolve=>setTimeout(resolve,20));
  async function wait(test,label){
    for(let i=0;i<2500;i++){
      if(q('[role=alert]')?.textContent)throw Error(q('[role=alert]').textContent);
      if(test())return;
      await tick();
    }
    throw Error(task+' '+label+' '+root()?.innerText.slice(-160));
  }
  async function click(s){
    await wait(()=>q(s)?.matches(':enabled, summary'),s);
    q(s).click();await tick();
  }
  async function set(s,value){
    await wait(()=>q(s)?.matches(':enabled'),s);
    const el=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
    await wait(()=>q(s)?.value===value,s);
    await tick();
  }
  const moved=n=>wait(()=>+root().dataset.count===n&&all('[data-embedding-plot] circle[fill="none"][opacity="1"]').length===n&&
    all('[data-replay-locations] [data-selected="true"]').length===n,'linked map '+n);
  if(task==='tree'||task==='entropy'){
    await click('[data-study-example]');
    await click('[data-seed-change]');
    await set('[data-setting=seed]','12345');
    await click('[data-seed-ok]');
    await set('[data-inspect-force]','66');
    if(!q('[data-legacy-vp]').checked)await click('[data-legacy-vp]');
    await click('button[type=submit]');
    await wait(()=>q('[data-forces="66"]'),'focal row');
    await click('[data-replay-map]');
  }
  if(task==='entropy'||task==='gaussian'){
    const info={};
    if(task==='entropy'){
      await click('[data-information] summary');
      info.examples=all('[data-distribution]').map(row=>[+row.dataset.h,+row.dataset.book]);
      const kl=()=>+q('[data-divergence]').dataset.divergence;
      info.kl=[kl()];
      await click('[data-reverse-p]');info.kl.push(kl());
      await set('[data-from-p]','0');await set('[data-to-q]','1');info.kl.push(kl());
    }else await set('[data-kernel]','gaussian');
    const n=task==='entropy'?8:27;
    await click('[data-mass-cut="'+(n===8 ? .5 : .9)+'"]');
    await moved(n);
    q(task==='entropy'?'[data-information] summary':'[data-effective]').scrollIntoView({block:task==='entropy'?'start':'center'});
    const {beta,effective}=q('[data-effective]').dataset;
    return {...info,beta:+beta,effective:+effective,size:all('[data-neighbor-rank]').length,
      cumulative:+q('[data-neighbor-rank="'+(n-2)+'"]').dataset.total};
  }
  if(task==='pair'){
    await click('[data-neighbor-rank="1"] button');
    await moved(2);
    return {probability:+q('[data-neighbor-rank="1"]').dataset.probability};
  }
  if(task==='tree'){
    await click('[data-angle="0"]');
    const exact=all('[data-box]').length;
    await click('[data-angle="0.8"]');
    const pooled=all('[data-box]').length;
    await click('[data-angle="0.5"]');
    const count=all('[data-box]').length;
    const summary=all('tr[data-cost]').map(row=>{
      const {cost,normalizer,rms,terms}=row.dataset;
      return {cost:+cost,z:+normalizer,rms:+rms,terms:+terms};
    });
    q('[data-box="0"]').dispatchEvent(new MouseEvent('click',{bubbles:true}));
    await moved(80);
    q('[data-boxes]').scrollIntoView({block:'center'});
    return {exact,pooled,count,summary,direct:+q('[data-direct-kl]').dataset.directKl};
  }
  if(task==='edge'){
    await set('[data-edge-choice]','1');
    await click('[data-edge-select]');
    await moved(2);
    const {targetSlot,edgeP,edgeQ,edgeTerm}=q('[data-target-slot]').dataset;
    return {slot:+targetSlot,p:+edgeP,q:+edgeQ,term:+edgeTerm};
  }
  await click('[data-compare-fit]');
  await wait(()=>q('[data-between]'),'local-fit comparison');
  const rows=all('[data-fit-series]').map(row=>({rank:+row.dataset.rank,
    counts:Array.from(row.querySelectorAll('[data-common]'),td=>+td.dataset.common)}));
  await click('[data-common-select]');
  await moved(3);
  q('[data-fit-comparison]').scrollIntoView({block:'center'});
  return {rows,between:+q('[data-between]').dataset.between};
}
async function visitTsneForces(h){
  await h.load('ItalyBanks',261);
  await h.open('tsne','Clusters');
  const r={passed:true};
  for(const [task,n] of [['tree',80],['edge',2],['coverage',3]]){
    r[task]=await h.study(exerciseTsneForces,task);
    r[task].keys=await h.selected(n);
    if(task!=='edge')await h.capture(task);
  }
  await h.close();
  return r;
}
module.exports={visitTsneForces,exerciseTsneForces};
