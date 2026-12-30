// Vol II Chapter 11. Exercise boundary and growth alternatives on actual
// Arizona county values. The two final labels remain the optimizer's output.
async function exerciseRegionMoves(kind){
  const root=()=>document.querySelector('[data-study="'+kind+'"]');
  const q=s=>root()?.querySelector(s);
  const all=s=>Array.from(root()?.querySelectorAll(s)||[]);
  const tick=()=>new Promise(resolve=>setTimeout(resolve,25));
  const count=()=>+root()?.dataset.count;
  const metric=k=>JSON.parse(q('[data-metric="'+k+'"]')?.title||'null');
  async function wait(test,label){
    for(let i=0;i<550;i++){
      const error=q('[role=alert]')?.textContent;
      if(error)throw Error(kind+' '+error);
      if(test())return;
      await tick();
    }
    throw Error(kind+' '+label+' '+root()?.innerText.slice(-320));
  }
  async function click(s){
    await wait(()=>q(s)&&!q(s).disabled,s);
    q(s).click();await tick();
  }
  await wait(()=>q('button[type=submit]'),'settings');
  const first=kind==='azp';
  const setting=k=>q('[data-setting="'+k+'"]')?.value;
  if(all('[data-variable]').sort((a,b)=>a.dataset.variable-b.dataset.variable).map(v=>v.value).join()!=='ue90'||
    (first?setting('initialField')!=='INITIAL':setting('boundField')!=='PO90'||+setting('bound')!==250000))
    throw Error('Unexpected Arizona fields '+root().innerText.slice(0,220));
  await click('button[type=submit]');
  await wait(()=>q('[data-worksheet]'),'first moves');
  const within=metric('withinSS');
  if(Math.abs(within-(first?1.9465361664:5.9754051413))>1e-8)throw Error('Unexpected within SS '+within);
  await click('[data-worksheet] summary');
  q('[data-worksheet]').scrollIntoView({block:'center'});
  if(first){
    await wait(()=>q('[data-move-target]'),'destination region');
    const select=q('[data-move-target]');
    select.value='3';select.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>q('[data-move-id="2"]'),'moves');
    const examples=[];
    for(const [id,reason,ss] of [[2,'disconnect',6.313995],[14,'noGain',6.249256],[3,'improve',2.521302]]){
      const sel='[data-move-id="'+id+'"]';
      await click(sel);
      await wait(()=>q('[data-trial]')?.dataset.trial===String(id)&&count()===1,'proposal '+id);
      const row=q(sel).closest('tr');
      const after=+row.querySelector('[data-swap-cost]').dataset.swapCost;
      if(row.querySelector('[data-swap-decision]').dataset.swapDecision!==reason||Math.abs(after-ss)>1e-6)
        throw Error('Unexpected swap '+row.innerText);
      examples.push([id,reason,after]);
    }
    await click('[data-recipient]');
    await wait(()=>count()===5&&all('[data-worksheet] [data-regions] [data-selected="true"]').length===5,'proposed region');
    return {within,examples,initial:+q('[data-first-ss]').dataset.firstSs};
  }
  await click('[data-growth-clear]');
  await wait(()=>count()===0,'clean selection');
  const growth=[];
  for(const [id,sum] of [[12,116379],[4,156595],[10,234253],[5,260807]]){
    await click('[data-grow="'+id+'"]');
    await wait(()=>+q('[data-growth-total]')?.dataset.growthTotal===sum,'population '+id);
    const verdict=q('[data-growth-verdict]').textContent;
    if(verdict!==(sum<250000?'Below minimum':'Meets bounds'))throw Error('Wrong growth test');
    growth.push([id,sum,verdict]);
  }
  return {within,growth,sums:metric('lowerSums')};
}
async function visitRegionMoves(h){
  const out={};
  await h.load('Arizona14',14);
  for(const [kind,ids] of [['azp',['3','4','8','11','12']],['maxp',['4','5','10','12']]]){
    await h.open(kind,'Clusters');
    const trial=await h.study(exerciseRegionMoves,kind);
    const keys=await h.selected(ids.length);
    if(keys.join()!==ids.sort().join())throw Error(kind+' '+keys);
    out[kind]={...trial,keys};
    await h.capture(kind+'-moves');
    await h.close();
  }
  return {...out,passed:true};
}
module.exports={visitRegionMoves};
