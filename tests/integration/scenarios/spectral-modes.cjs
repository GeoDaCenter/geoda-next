// Original Spirals rows only. The application receives no solver fixture.
async function inspectSpectralModes(task){
  const kind='spectral';
  const root=()=>document.querySelector('[data-study="'+kind+'"]');
  const q=s=>root()?.querySelector(s);
  const all=s=>Array.from(root()?.querySelectorAll(s)||[]);
  const tick=()=>new Promise(resolve=>setTimeout(resolve,25));
  async function wait(test,label){
    for(let i=0;i<600;i++){
      if(q('[role=alert]')?.textContent)throw Error(q('[role=alert]').textContent);
      if(test())return;
      await tick();
    }
    throw Error(task+' '+label+' '+root()?.innerText.slice(-225));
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
    await wait(()=>q(s)?.matches(':enabled'),s);
    q(s).click();
    await tick();
  }
  const linked=n=>wait(()=>+root().dataset.count===n&&all('[data-regions] [data-selected="true"]').length===n,'linked '+n);
  const run=()=>click('form button[type=submit]');
  if(task==='saved'){
    const names=['SPComp','SP1','SP2'];
    await wait(()=>document.querySelector('tbody[data-epoch]')?.closest('table').ariaBusy==='false'&&
      names.every(n=>document.querySelector('[data-column="'+n+'"]')),'saved fields');
    return names;
  }
  if(task==='save'){q('[data-save-modes]').click();return;}
  if(task==='isolates'){
    await click('[data-mode-isolates]');
    await linked(3);
    return {count:3};
  }
  const single=task==='mutual3Single',neighbors=task==='mutual4'?4:3;
  await set('[data-setting=affinity]',task==='knn3'?'knn':'mutual');
  await set('[data-setting=neighbors]',String(neighbors));
  await set('[data-mode-solver]',single?'single':'full');
  await run();
  await wait(()=>q('[data-modes="'+(single?'single':'full')+'"]')&&q('[data-spectral-ari]'),'spectral modes');
  const meta=q('[data-modes]').dataset;
  const axes=all('[data-axis-used]').map(el=>{
    const d=el.dataset;
    return {rank:+d.axisRank,multiplicity:+d.axisCount,value:+d.axisUsed,lowest:+d.axisMin};
  });
  const groups=all('[data-mode-group]').map(e=>+e.dataset.members);
  const cells=all('[data-mode-cell]').map(e=>[e.dataset.modeCell,+e.dataset.members]);
  const selector=single?'[data-mode-cell="10-2"]':task==='knn3'?'[data-mode-group="1"]':
      task==='mutual4'?'[data-mode-group="2"]':'[data-mode-group="10"]';
  const count=+q(selector).dataset.members;
  await click(selector);
  await linked(count);
  if(single&&+q(selector).dataset.active!==count)throw Error('split component highlight');
  q('[data-modes]').scrollIntoView({block:'start'});
  return {axes,groups,cells,count,isolates:+q('[data-mode-isolates]').dataset.modeIsolates,
    ncut:+meta.ncut,ratio:+meta.fit,ari:+q('[data-spectral-ari]').textContent};
}

async function visitSpectralModes(h){
  await h.load('Spirals',300);
  await h.open('spectral','Clusters');
  const result={passed:true};
  for(const task of ['knn3','mutual4','mutual3','isolates','mutual3Single']){
    const item=await h.study(inspectSpectralModes,task);
    item.keys=await h.selected(item.count);
    if(task==='mutual3'||task==='mutual3Single')await h.capture(task==='mutual3'?'spectrum':'projected');
    result[task]=item;
  }
  await h.study(inspectSpectralModes,'save');
  result.saved=await h.table(inspectSpectralModes,'saved');
  await h.closeAfterSave();
  result.after=await h.selected(31);
  return result;
}
module.exports={visitSpectralModes};
