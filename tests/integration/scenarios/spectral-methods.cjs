// Original Spirals rows only. The application receives no solver fixture.
async function compareSpectralMethods(task){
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
  const run=()=>click('form button[type=submit]');  if(task==='fit'){
    await set('[data-setting=affinity]','knn');
    await set('[data-setting=neighbors]','3');
    await run();
    await click('[data-compare115]');
    await wait(()=>all('[data-fit115]').length===3,'fits');
    return Object.fromEntries(all('[data-fit115]').map(box=>[box.dataset.fit115,{
      ...JSON.parse(box.dataset.measures),links:box.querySelectorAll('svg line').length,
      n:box.querySelectorAll('svg circle').length,disabled:box.querySelector('[data-cut115]').disabled
    }]));
  }
  const spec={
    kmeans:['[data-fit115="kmeans"] [data-cut115]',21],
    pam:['[data-fit115="pam"] [data-cut115]',20],
    spectral:['[data-fit115="spectral"] [data-group115="1"]',150]
  };
  const [button,n]=spec[task];
  await click(button);
  await linked(n);
  const orange=()=>all('[data-fit115]').map(box=>box.querySelectorAll('circle[fill="#ff6313"]').length);
  await wait(()=>orange().every(v=>v===n),'highlight in all fits');
  q(button).scrollIntoView({block:'center'});
  return {count:n,orange:orange()};
}
async function visitSpectralMethods(h){
  await h.load('Spirals',300);
  await h.open('spectral','Clusters');
  const result={passed:true,fit:await h.study(compareSpectralMethods,'fit')};
  for(const task of ['kmeans','pam','spectral']){
    const r=await h.study(compareSpectralMethods,task);
    r.keys=await h.selected(r.count);
    if(task!=='pam')await h.capture(task==='kmeans'?'split':'patterns');
    result[task]=r;
  }
  return result;
}
module.exports={visitSpectralMethods};
