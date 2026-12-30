const {selectMapAxes}=require('./thematic-maps.cjs');

async function inspectSpatialRepair(task){
  const root=()=>document.querySelector('[data-study=scmeans]');
  const q=s=>root()?.querySelector(s);
  const all=s=>Array.from(root()?.querySelectorAll(s)||[]);
  const tick=()=>new Promise(resolve=>setTimeout(resolve,20));
  async function wait(test,label){
    for(let i=0;i<1100;i++){
      const error=q('[role=alert]')?.textContent;
      if(error)throw Error(task+' · '+error);
      if(test())return;
      await tick();
    }
    throw Error(task+' · '+label+' '+root()?.innerText.slice(-180));
  }
  async function click(s){
    await wait(()=>q(s)&&!q(s).disabled,s);
    q(s).click();
    await tick();
  }
  async function set(s,v){
    await wait(()=>q(s)&&!q(s).disabled,s);
    const input=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input),'value').set.call(input,v);
    input.dispatchEvent(new Event(input.tagName==='SELECT'?'change':'input',{bubbles:true}));
    await tick();
    await wait(()=>q(s)?.value===v,s+' '+v);
  }
  if(task==='first'){
    await click('[data-trace-repair]');
    await click('button[type=submit]');
    await wait(()=>q('[data-repair-step="1"]'),'repair history');
    await set('[data-move111]','4');
  }else if(task==='grown')await click('[data-related="72"]');
  else if(task==='end')await click('[data-final-move]');
  else if(task==='seed')await set('[data-move111]','7');
  const rootStep=q('[data-repair-step]');
  const d=rootStep.dataset;
  const read=e=>({ratio:+e.dataset.ratio,parts:+e.dataset.parts});
  const chosen=q('[data-destination][aria-pressed=true]');
  const selector={first:'[data-start111]',seed:'[data-move-slots]',grown:'[data-move-slots]',
    arrival:'[data-arrivals111]',target:'[data-destination][aria-pressed=true]',end:'[data-move-slots]'}[task];
  const n=Number(q(selector).textContent.match(/(\d+)\D*$/)[1]);
  await click(selector);
  await wait(()=>+root().dataset.count===n&&all('[data-regions]').length===3&&all('[data-regions]').every(
    svg=>svg.querySelectorAll('[data-selected="true"]').length===n),'linked '+n);
  rootStep.scrollIntoView({block:'start'});
  return {step:+d.repairStep,len:+d.repairLength,from:+d.repairFrom,to:+d.repairTo,
    views:all('[data-move-map]').map(read),sizes:all('[data-destination]').map(el=>+el.dataset.size),
    choice:+chosen.dataset.destination,n};
}
async function visitSpatialRepair(h){
  await h.load('Ceara',184);
  await h.toolbar(selectMapAxes);
  await h.open('scmeans','Clusters');
  const result={passed:true};
  for(const task of ['first','seed','grown','arrival','target','end']){
    const item=await h.study(inspectSpatialRepair,task);
    item.keys=await h.selected(item.n);
    result[task]=item;
    if(['first','grown','end'].includes(task))await h.capture(task);
  }
  await h.close();
  return result;
}
module.exports={visitSpatialRepair};
