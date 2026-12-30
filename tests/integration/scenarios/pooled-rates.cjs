const {selectMapAxes}=require('./thematic-maps.cjs');
async function inspectPooledRates(task){
  const root=()=>document.querySelector('[data-study="validity22"],[data-study="match22"]');
  const q=s=>root()?.querySelector(s);
  const all=s=>Array.from(root()?.querySelectorAll(s)||[]);
  const tick=()=>new Promise(resolve=>setTimeout(resolve,22));
  async function wait(test,label){
    for(let i=0;i<4000;i++){
      const error=q('[role=alert]')?.textContent;
      if(error)throw Error(task+' · '+error);
      if(test())return;
      await tick();
    }
    throw Error(task+' · '+label+' '+root()?.innerText.slice(-220));
  }
  async function click(s){
    await wait(()=>q(s)&&!q(s).disabled,s);
    q(s).click();
    await tick();
  }
  if(task==='saved'){
    const names=['Pool_A','Pool_B'];
    await wait(()=>document.querySelector('tbody[data-epoch]')?.closest('table').ariaBusy==='false'&&
      names.every(n=>document.querySelector('[data-column="'+n+'"]')),'saved rate fields');
    return names;
  }
  if(task==='save'){q('[data-save131]').click();return}
  for(const [name,value] of [['origin','schc'],['target',task]]){
    const s='[data-regional-setting="'+name+'"]';
    await wait(()=>q(s)&&!q(s).disabled,s);
    q(s).value=value;
    q(s).dispatchEvent(new Event('change',{bubbles:true}));await tick();
  }
  await click('button[type=submit]');
  await click('[data-pooled131] summary');
  await click('[data-pool131]');
  await click('[data-switch131]');
  const n=task==='skater'?83:3;
  const selected=()=>all('[data-regions]').map(svg=>svg.querySelectorAll('[data-slot][data-selected="true"]').length);
  await wait(()=>+root().dataset.count===n&&selected().length===5&&selected().every(v=>v===n),'linked rate maps');
  const summary=all('[data-summary131]').map(box=>[+box.dataset.number,+box.querySelector('[data-above131]').dataset.above131,
    +box.querySelector('[data-flag131]').dataset.flag131]);
  q('[data-pooled131]').scrollIntoView({block:'start'});
  return {n,summary,linked:selected(),rate:+q('[data-overall131]').textContent};
}
async function visitPooledRates(h){
  await h.load('Ceara',184);
  await h.toolbar(selectMapAxes);
  await h.open('validity22','Clusters');
  const result={passed:true};
  for(const task of ['skater','redcap']){
    const r=await h.study(inspectPooledRates,task);
    r.keys=await h.selected(r.n);
    await h.capture(task==='skater'?'pool':'rates');
    result[task]=r;
  }
  await h.study(inspectPooledRates,'save');
  result.saved=await h.table(inspectPooledRates,'saved');
  await h.closeAfterSave();
  result.after=await h.selected(3);
  return result;
}
module.exports={visitPooledRates};
