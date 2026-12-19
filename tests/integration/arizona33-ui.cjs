// GeoDa II §10.2–10.4. The same event sequence executes on both hosts.
async function exerciseArizona33(kind){
  const root=()=>document.querySelector('[data-study="'+kind+'"]');
  const q=s=>root()?.querySelector(s);
  const all=s=>Array.from(root()?.querySelectorAll(s)||[]);
  const tick=()=>new Promise(resolve=>setTimeout(resolve,20));
  async function wait(check,label){
    for(let i=0;i<500;i++){
      const error=q('[role=alert]')?.textContent;
      if(error)throw Error(kind+' '+error);
      if(check())return;
      await tick();
    }
    throw Error(kind+' '+label+' '+root()?.innerText.slice(-200));
  }
  async function set(s,value){
    await wait(()=>q(s)?.matches(':enabled'),s);
    const el=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
    await tick();
    await wait(()=>q(s)?.value===value,s+' '+value);
  }
  await wait(()=>q('.region21 select[multiple]'),'input');
  const fields=q('.region21 select[multiple]');
  for(const opt of fields.options)opt.selected=opt.value==='ue90';
  fields.dispatchEvent(new Event('change',{bubbles:true}));
  await tick();
  if(kind!=='skater')await set('[data-regional-setting="linkage"]','complete');
  await set('[data-regional-setting="k"]','4');
  q('[data-region-explain]').click();
  await tick();
  q('.region21 button[type=submit]').click();
  await wait(()=>q('[data-step-cost]')&&all('[data-regions] [data-slot]').length===14,'regionalization');
  const ratio=+q('[data-region-ratio]').textContent;
  if(ratio!==(kind==='schc'?.902224:.939986))throw Error(kind+' '+ratio);
  const step=()=>({cost:+q('[data-step-cost]').dataset.stepCost,
    ids:q('[data-step-pick]').dataset.stepPick.split(', ').map(Number).sort((a,b)=>a-b)});
  const merges=[],cuts=[];
  if(kind!=='skater'){
    merges.push(step());
    if(merges[0].ids.join()!=='8,14'||Math.abs(merges[0].cost-.03)>.005)throw Error('Initial linkage');
    q('[data-next-step]').click();
    await wait(()=>q('[data-step-number]').value==='2','second merge');
    merges.push(step());
    if(merges[1].ids.join()!=='8,9,14')throw Error('Updated linkage');
    if(kind==='redcap')await set('[aria-label="Tree operation"]','cut');
  }
  if(kind!=='schc'){
    for(const [i,pair] of ['5,10','8,11','1,10'].entries()){
      await set('[data-step-number]',String(i+1));
      const actual=step();
      if(actual.ids.join()!==pair||Math.abs(actual.cost-[9.820,1.441,.958][i])>.001)throw Error('Incorrect cut '+JSON.stringify(actual));
      if(all('tr[data-eligible]').length!==13-i)throw Error('Candidate count');
      cuts.push(actual);
    }
    await set('[data-step-number]','1');
  }
  q('[data-step-pick]').click();
  const selected=kind==='schc'?3:2;
  await wait(()=>+root().dataset.count===selected&&all('[data-regions] [data-slot][fill="#ff6313"]').length===selected,'map selection');
  return {kind,ratio,merges,cuts,selected};
}
async function visitArizona33(h){
  const answer={};
  await h.load('Arizona14',14);
  for(const kind of ['schc','skater','redcap']){
    await h.open(kind,'Clusters');
    const report=await h.study(exerciseArizona33,kind);
    const keys=await h.selected(report.selected);
    if(keys.join()!==(kind==='schc'?'14,8,9':'10,5'))throw Error(kind+' '+keys);
    answer[kind]={...report,keys};
    await h.capture('az-'+kind);
    await h.close();
  }
  return {...answer,passed:true};
}
module.exports={visitArizona33};
