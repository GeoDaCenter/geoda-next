const {selectMapAxes}=require('./thematic-maps.cjs');

async function inspectMaxpGrowth(task){
  const q=s=>document.querySelector(s);
  const tick=()=>new Promise(resolve=>setTimeout(resolve,25));
  async function wait(test,label){
    for(let i=0;i<8000;i++){
      const error=q('[data-study] [role=alert]')?.textContent;
      if(error)throw Error(task+' · '+error);
      if(test())return;
      await tick();
    }
    throw Error('Max-p '+task+' '+label+' '+document.body.innerText.slice(-180));
  }
  async function set(s,value){
    await wait(()=>q(s)&&!q(s).disabled,s);
    const el=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
    await tick();
    await wait(()=>q(s)?.value===String(value),s+' '+value);
  }
  async function click(s){
    await wait(()=>q(s)&&!q(s).disabled,s);
    q(s).click();
    await tick();
  }
  await click('[data-zone="'+task+'"]');
  if(task==='max10')await click('[data-inspect-growth]');
  if(task==='max5')await click('[data-serial-maxp]');
  await click('[data-study="maxp"] button[type=submit]');
  await wait(()=>q('[data-maxp-candidates]')&&q('[data-metric=withinSS]'),'Max-p solution');
  const g=q('[data-maxp-candidates]').dataset;
  const read=()=>{
    const d=q('[data-finalist-index]').dataset;
    return {index:+d.finalistIndex,initialSS:+d.startCost,withinSS:+d.endCost,seed:+d.growthSeed,searchSeed:+d.localSeed};
  };
  const frequency=Object.fromEntries(Array.from(document.querySelectorAll('[data-growth-p]'),e=>[e.dataset.growthP,+e.dataset.frequency]));
  const num=+g.maxpCandidates;
  const positions=+g.winner;
  const initial=read();
  await set('[data-pick-finalist]',String(num-1));
  const last=read();
  await click('[data-pick-best]');
  if(read().index!==positions||initial.index!==positions)throw Error('Winner changed');
  const moved=+q('[data-maxp-moved]').dataset.maxpMoved;
  await click('[data-maxp-moved]');
  await wait(()=>document.querySelectorAll('[data-regions] [data-selected="true"]').length===moved,'reassigned municipalities');
  q('[data-maxp-candidates]').scrollIntoView({block:'start'});
  const metric=key=>+q('[data-metric="'+key+'"]').title;
  return {moved,frequency,initial,last,num,regions:+g.mapP,bound:+g.growthBound,serial:g.serial==='true',
    initialSS:metric('initialSS'),withinSS:metric('withinSS'),betweenRatio:metric('betweenRatio')};
}
async function visitMaxpGrowth(h){
  await h.load('Ceara',184);
  await h.toolbar(selectMapAxes);
  await h.open('maxp','Clusters');
  const result={passed:true};
  for(const task of ['max10','max5','max3']){
    const row=await h.study(inspectMaxpGrowth,task);
    row.keys=await h.selected(row.moved);
    if(task!=='max10')await h.capture(task);
    result[task]=row;
  }
  await h.close();
  return result;
}
module.exports={visitMaxpGrowth};
