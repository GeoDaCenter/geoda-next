const {selectMapAxes}=require('./thematic-maps.cjs');

async function inspectCoordinateWeights(task){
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
  if(task==='save'){q('#hierarchy-save').click();return;}
  if(task==='saved'){
    await wait(()=>document.querySelector('tbody[data-epoch]')?.closest('table').ariaBusy==='false'&&
      document.querySelector('[data-column=CLscaled]'),'CLscaled');
    return 'CLscaled';
  }
  if(task==='kmeans'){
    await set('[data-regional-setting=mode]','only');
    await click('[data-ceara-projection]');
    await click('[data-compare-scale]');
  }
  await set('[data-regional-setting=method]',task);
  await click('button[type=submit]');
  await wait(()=>all('[data-scale-map]').length===2&&all('[data-regions]').length===3,'scale maps');
  const variants=all('[data-scale-map]').map(el=>({ratio:+el.dataset.ratio,largest:+el.dataset.max}));
  const rawRatio=+q('[data-raw-ratio]').dataset.rawRatio;
  const scales=q('[data-scales]').dataset.sd.split(',').map(Number);
  const overlap=Array(12).fill(0);
  for(const el of all('[data-shared]'))overlap[+el.dataset.shared]=+el.dataset.members;
  const n=Math.max(...overlap);
  await click('[data-shared="'+overlap.indexOf(n)+'"]');
  await wait(()=>all('[data-regions]').every(el=>el.querySelectorAll('[data-selected="true"]').length===n),'shared members');
  await click('[data-scale-view="1"]');
  await set('#hierarchy-field','CLscaled');
  if(+q('[data-region-ratio]').textContent!==+variants[1].ratio.toFixed(6))throw Error('save view');
  q('[data-scales]').scrollIntoView({block:'start'});
  return {variants,scales,rawRatio,overlap,n};
}

async function visitCoordinateWeights(h){
  await h.load('Ceara',184);
  await h.toolbar(selectMapAxes);
  await h.open('scmeans','Clusters');
  const result={passed:true};
  for(const task of ['kmeans','pam','ward','spectral']){
    const item=await h.study(inspectCoordinateWeights,task);
    item.keys=await h.selected(item.n);
    result[task]=item;
    if(task==='ward'||task==='spectral')await h.capture(task);
  }
  await h.study(inspectCoordinateWeights,'save');
  result.saved=await h.table(inspectCoordinateWeights,'saved');
  await h.closeAfterSave();
  result.after=await h.selected(15);
  return result;
}
module.exports={visitCoordinateWeights};
