async function exerciseMultivariateLisa(kind,reverse=false){
  const root=()=>document.querySelector('[data-study="'+kind+'"]');
  const q=s=>root()?.querySelector(s);
  const stats=()=>JSON.parse(root()?.dataset.numbers||'null');
  const tick=()=>new Promise(resolve=>setTimeout(resolve,20));
  async function wait(condition){
    for(let i=0;i<750;i++){
      const error=q('[role=alert]');
      if(error)throw Error(kind+' '+error.textContent);
      if(condition())return;
      await tick();
    }
    throw Error(kind+' '+condition+' '+root()?.innerText.slice(-310));
  }
  async function click(s){
    try {await wait(()=>q(s)?.matches(':enabled'))} catch(error){throw Error(s+' '+error)}
    q(s).click();await tick();
  }
  async function set(s,value){
    await wait(()=>q(s)?.matches(':enabled'));
    const input=q(s);
    if(input instanceof HTMLInputElement){
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,String(value));
      input.dispatchEvent(new Event('input',{bubbles:true}));
    }else{
      if(input.multiple)for(const opt of input.options)opt.selected=value.includes(opt.value);
      else input.value=value;
      input.dispatchEvent(new Event('change',{bubbles:true}));
    }
    await tick();
  }
  const fields=['ChldPvt14','EP_CROWD','EP_UNINSUR'];
  if(reverse){await click('#lisa26-options');await click('#lisa-settings');await click('#lisa28-reverse');}
  else{
    if(kind==='localBi'){
      await set('#moran24-variable-0',fields[0]);
      await set('#moran24-variable-1',fields[1]);
    }else{
      await wait(()=>q('#lisa28-fields'));
      if(q('#lisa28-fields').closest('details'))q('#lisa28-fields').closest('details').open=true;
      if(q('#lisa28-fields [data-clear-variables]:enabled'))await click('#lisa28-fields [data-clear-variables]');
      for(const name of fields)await click('#lisa28-fields input[value="'+name+'"]');
      if(q('#lisa28-fields').closest('details'))q('#lisa28-fields').closest('details').open=false;
    }
    if(kind!=='neighborMatch')await set('#lisa26-weights','@knn');
    await set('#lisa28-epsg',3435);
    if(+q('#lisa28-epsg').value!==3435||+q('#lisa28-k').value!==6)throw Error('Expected Illinois East k6');
  }
  if(kind==='neighborMatch'){
    await click('#neighbor28-run');await click('#neighbor28-preview');
    await wait(()=>stats()?.k===6&&q('[data-match-card="2"]'));
    const counts=stats().counts;
    if(counts.map(g=>g.n).join()!=='680,101,10'||Math.abs(counts[2].p-.000707376907933235)>1e-13)
      throw Error('Local Neighbor Match '+JSON.stringify(stats()));
    await click('#neighbor28-select');
    await wait(()=>+root().dataset.count===10);
    await click('#neighbor28-graphs');
    await wait(()=>q('[data-match-graph="matches"]'));
    const slots=Array.from(root().querySelectorAll('[data-match-graph="matches"] [data-marked=true]')).map(el=>+el.dataset.slot);
    if(slots.length!==10)throw Error('Match map selection');
    return {...stats(),slots};
  }
  if(q('#lisa26-next'))await click('#lisa26-next');
  await click('#lisa26-run');
  await wait(()=>stats()?.permutations===999&&q('[data-lisa-cluster="1"]'));
  const counts=stats().counts;
  if(kind==='localBi'){
    const expected=reverse?[434,109,164,72,12]:[475,90,154,34,38];
    if(counts.join()!==expected.join())throw Error('Bivariate '+JSON.stringify(stats()));
    await click('[data-lisa-cluster="3"]');
    await wait(()=>+root().dataset.count===counts[3]);
  }else{
    if(counts.join()!=='293,492,6')throw Error('Multivariate '+JSON.stringify(stats()));
    await click('#lisa26-options');await click('#lisa-display-menu');
    await click('#lisa26-show-scatter');
    await click('[data-lisa-cluster="2"]');
    await wait(()=>+root().dataset.count===6);
  }
  return stats();
}
async function visitMultivariateLocalMaps(h){
  const result={passed:true};
  await h.load('ChicagoSDOH',791);
  for(const [kind,step,n,tag] of [['localBi','forward',34,'lisa-bivariate'],['gearyMulti','multi',6,'lisa-geary-multi'],['neighborMatch','match',10,'neighbor-match']]){
    await h.open(kind,'Space');
    result[step]={...await h.study(exerciseMultivariateLisa,kind),keys:await h.selected(n)};
    if(kind==='neighborMatch'){
      for(const role of ['attribute','spatial'])await h.linked(role,require('./linked-marks.cjs'),role,result[step].slots);
      delete result[step].slots;
    }
    if(kind==='gearyMulti')await h.parallel(require('./linked-parallel.cjs'),6);
    await h.capture(tag);
    if(kind==='localBi')result.reverse={...await h.study(exerciseMultivariateLisa,kind,true),keys:await h.selected(72)};
    await h.close();
  }
  return result;
}
module.exports={visitMultivariateLocalMaps,exerciseMultivariateLisa};
