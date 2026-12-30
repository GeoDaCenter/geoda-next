async function exerciseDissimilarity(task){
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
  const read=()=>({
    k:+q('[data-loss-cut]').dataset.lossCut,metric:q('[data-loss-cut]').dataset.metric103,
    sums:all('[data-term]').map(el=>+el.dataset.term),
    counts:all('[data-term]').map(el=>+el.dataset.count103),
    wss:+q('[data-wss]').dataset.wss,
    first:q('[data-part]').dataset.part.split(',').map(Number),
    nearest:all('[data-nearest]').map(el=>el.disabled?null:[+el.dataset.neighbor,+el.dataset.distance103]),
    outsiders:+q('[data-nearer]').dataset.nearer
  });
  const seven=task==='seven';
  if(seven||task==='ward'){
    if(seven){
      for(const option of q('#model-x').querySelectorAll('[data-candidate]')){
        if(option.checked!==['X','Y'].includes(option.value))option.click();
      }
      await tick();
      await set('#hierarchy-transform','raw');
    }
    await set('#model-k',seven?'2':'5');
    if(!q('#hierarchy-original').checked)await click('#hierarchy-original');
    await click('#hierarchy-loss');
  }else{
    await set('#model-k','5');
    await set('#hierarchy-linkage','complete');
    await set('#hierarchy-distance','manhattan');
  }
  await click('#model-run');
  await wait(()=>q('[data-metric103="'+(task==='complete'?'manhattan':'euclidean')+'"]'),'pairwise loss');
  const before=read();
  let after=null;
  if(task==='seven'||task==='ward'){
    const k=seven?7:8;
    await click('[data-loss-k="'+k+'"]');
    await wait(()=>+q('[data-cut]').dataset.cut===k&&+q('[data-loss-cut]').dataset.lossCut===k,'linked tree cut');
    after=read();
  }
  const n=task==='ward'?after.outsiders:2;
  await click(task==='ward'?'[data-nearer]':'[data-nearest="1"]');
  await brush(n);
  q('[data-loss-cut]').scrollIntoView({block:'center'});
  return {before,after,n};
}
async function visitClusterDissimilarity(h){
  const result={passed:true};
  for(const task of ['seven','ward','complete']){
    if(task!=='complete'){
      const seven=task==='seven';
      await h.load(seven?'SevenPoints':'ChicagoCCA',seven?7:77);
      await h.open('ward','Clusters');
    }
    const item=await h.study(exerciseDissimilarity,task);
    item.keys=await h.selected(item.n);
    result[task]=item;
    if(task!=='seven')await h.capture(task);
    if(task!=='ward')await h.close();
  }
  return result;
}
module.exports={visitClusterDissimilarity};
