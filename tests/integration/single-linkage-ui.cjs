// Vol. 2 §5.3.1.5. Reuse the same ordinary Clusters menu on both hosts.
async function exerciseSingleLinkage(){
  const root=()=>document.querySelector('[data-study="ward"]');
  const q=s=>root()?.querySelector(s);
  const all=s=>Array.from(root()?.querySelectorAll(s)||[]);
  const tick=()=>new Promise(resolve=>setTimeout(resolve,20));
  async function wait(check,label){
    for(let i=0;i<500;i++){
      const error=q('[role=alert]')?.textContent;
      if(error)throw Error('Seven: '+error);
      if(check())return;
      await tick();
    }
    throw Error('Seven: '+label+' '+root()?.innerText.slice(-200));
  }
  async function set(s,value){
    await wait(()=>q(s)?.matches(':enabled'),s);
    const el=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
    await tick();
    await wait(()=>q(s)?.value===value,s+' '+value);
  }
  await wait(()=>q('#model-x'),'inputs');
  for(const option of q('#model-x').querySelectorAll('[data-candidate]')){
    if(option.checked!==['X','Y'].includes(option.value))option.click();
  }
  await tick();
  await set('#model-k','2');
  await set('#hierarchy-transform','raw');
  await set('#hierarchy-linkage','single');
  q('#hierarchy-explain').click();
  await tick();
  q('#model-run').click();
  await wait(()=>q('[data-step-number]')&&all('[data-leaf]').length===7,'tree');
  const records=[];
  const pairs=['4,5','4,5,7','1,2','3,4,5,7','3,4,5,7,6','1,2,3,4,5,6,7'];
  for(let i=0;i<6;i++){
    await set('[data-step-number]',String(i+1));
    const ties=+q('[data-tied-pairs]').dataset.tiedPairs;
    const cost=+q('[data-step-cost]').dataset.stepCost;
    const pair=q('[data-step-pick]').dataset.stepPick.replaceAll(' ','');
    if(pair!==pairs[i]||ties!==[1,1,3,2,1,1][i]||all('[data-minimum=true]').length!==2*ties||
       +cost.toFixed(2)!==[1,2,2.24,2.24,2.24,2.83][i])throw Error('Seven: step '+(i+1)+' '+[pair,ties,cost]);
    records.push({pair,ties,cost});
  }
  await set('[data-step-number]','3');
  const candidate=q('[title="3 × 4, 5, 7"]');
  if(candidate.dataset.minimum!=='true'||candidate.dataset.picked!=='false')throw Error('Tie marking');
  candidate.scrollIntoView({block:'center'});
  candidate.click();
  await wait(()=>+root().dataset.count===4&&all('[data-leaf][fill="#ff681d"]').length===4,'dendrogram brush');
  return {records,selected:4};
}
async function visitSingleLinkageExample(h){
  await h.load('SevenPoints',7);
  await h.open('ward','Clusters');
  const report=await h.study(exerciseSingleLinkage);
  const keys=await h.selected(report.selected);
  if(keys.join()!=='3,4,5,7')throw Error('Unexpected IDs '+keys);
  await h.capture('single-linkage');
  await h.close();
  return {...report,keys,passed:true};
}
module.exports={visitSingleLinkageExample};
