// Vol. 2 §5.3.1 and §5.4.6. Reuse the same ordinary Clusters menu on both hosts.
async function exerciseLinkageComparison(task){
  const root=()=>document.querySelector('[data-study="ward"]');
  const q=s=>root()?.querySelector(s);
  const all=s=>Array.from(root()?.querySelectorAll(s)||[]);
  const tick=()=>new Promise(resolve=>setTimeout(resolve,20));
  async function wait(check,label){
    for(let i=0;i<500;i++){
      const error=q('[role=alert]')?.textContent;
      if(error)throw Error('Hierarchy: '+error);
      if(check())return;
      await tick();
    }
    throw Error('Hierarchy: '+label+' '+root()?.innerText.slice(-200));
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
  const click=async s=>{await wait(()=>q(s)&&!q(s).disabled,s);q(s).click();await tick()};
  const brush=async n=>wait(()=>+root().dataset.count===n&&all('[data-leaf][fill="#ff681d"]').length===n,'brush '+n);
  if(task==='seven'){
    for(const option of q('#model-x').querySelectorAll('[data-candidate]')){
      if(option.checked!==['X','Y'].includes(option.value))option.click();
    }
    await tick();
    await set('#model-k','2');
    await set('#hierarchy-transform','raw');
    await click('#hierarchy-explain');
    const methods={};
    for(const name of ['single','complete','average','ward']){
      await set('#hierarchy-linkage',name);
      if(name==='ward'&&!q('#hierarchy-original').checked)await click('#hierarchy-original');
      await click('#model-run');
      await wait(()=>q('[data-update-linkage="'+name+'"]'),'matrix '+name);
      await set('[data-step-number]','2');
      if(!q('[data-update-linkage]').open)await click('[data-update-linkage] summary');
      const rows=[];
      for(let i=0;i<4;i++){
        await set('select[aria-label="Cluster P"]',String(i));
        rows.push({p:q('select[aria-label="Cluster P"]').selectedOptions[0].textContent,
          calculated:+q('[data-update-distance]').dataset.updateDistance,observed:+q('[data-update-observed]').dataset.updateObserved});
      }
      methods[name]={rows,formula:q('[data-update-linkage]').innerText.split('New distance = ')[1].split('\n')[0]};
    }
    await set('select[aria-label="Cluster P"]','1');
    await click('[data-update-select]');
    await brush(2);
    q('[data-update-linkage]').scrollIntoView({block:'center'});
    return {methods,selected:2};
  }
  await set('#model-k','5');
  if(!q('#hierarchy-original').checked)await click('#hierarchy-original');
  await click('#model-run');
  await click('[data-pin-cut]');
  const stats={};
  async function read(id){
    await wait(()=>q('[data-cuts-compare="'+id+'"] [data-affected]'),id);
    stats[id]={lost:+q('[data-separated]').dataset.separated,gained:+q('[data-joined]').dataset.joined,
      changed:+q('[data-affected]').dataset.affected};
  }
  await read('zscore-ward-euclidean-5');
  for(let i=6;i<=8;i++){
    q('[data-cut]').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));
    await wait(()=>+q('[data-cut]').dataset.cut===i,'cut '+i);
  }
  await read('zscore-ward-euclidean-8');
  await click('[data-tree-expand]');
  await click('[data-tree-summary]');
  await wait(()=>all('[data-tree-group]').length===8,'summary reflects cut');
  const sizes=all('[data-tree-groups] tbody tr').map(row=>+row.cells[1].textContent);
  if(sizes.reduce((a,b)=>a+b,0)!==77)throw Error('Lost dendrogram observations');
  await click('[data-tree-group="1"]');
  await wait(()=>+root().dataset.count===sizes[0],'tree summary linked selection');
  await click('[data-tree-chart]');
  await click('[data-tree-expand]');
  await set('#model-k','5');
  await set('#hierarchy-linkage','complete');
  await set('#hierarchy-distance','manhattan');
  await click('#model-run');
  await read('zscore-complete-manhattan-5');
  await set('#hierarchy-transform','range');
  await click('#model-run');
  await read('range-complete-manhattan-5');
  await click('[data-affected]');
  await brush(64);
  await click('[data-cuts-compare] details summary');
  const overlap='2-1';
  await click('[data-cut-overlap="'+overlap+'"]');
  await brush(4);
  q('[data-cuts-compare]').scrollIntoView({block:'start'});
  return {stats,overlap,selected:4,warning:q('[data-cuts-compare]').innerText.includes('Interpret the ratios separately.')};
}
async function visitLinkageComparison(h){
  await h.load('SevenPoints',7);
  await h.open('ward','Clusters');
  const seven=await h.study(exerciseLinkageComparison,'seven');
  seven.keys=await h.selected(seven.selected);
  await h.capture('update');
  await h.close();
  await h.load('ChicagoCCA',77);
  await h.open('ward','Clusters');
  const compare=await h.study(exerciseLinkageComparison,'compare');
  compare.keys=await h.selected(compare.selected);
  await h.capture('compare-cut');
  await h.study(()=>document.querySelector('[data-tree-expand]').click());
  await h.capture('dendrogram');
  await h.close();
  return {passed:true,seven,compare};
}
module.exports={visitLinkageComparison};
