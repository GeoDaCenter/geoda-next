async function inference34(step){
  const root=()=>document.querySelector('[data-study="moran"]');
  const q=s=>root()?.querySelector(s);
  const delay=()=>new Promise(r=>setTimeout(r,20));
  async function wait(test){
    for(let i=0;i<700;i++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').textContent);
      if(test())return;
      await delay();
    }
    throw Error('Inference '+test+' '+root()?.innerText.slice(-270));
  }
  async function click(selector){
    await wait(()=>q(selector)?.matches(':enabled'));
    q(selector).click();await delay();
  }
  if(step==='queen'||step==='rook'){
    await wait(()=>q('#moran23-weights'));
    if(step==='rook'){
      await click('#moran23-done');
      const w=q('#moran23-weights');
      w.value='@rook';w.dispatchEvent(new Event('change',{bubbles:true}));await delay();
    }
    await click('#moran23-run');
    await wait(()=>q('[data-moran-i]')&&q('#moran23-lowess'));
    if(step==='queen')await click('#moran23-lowess');
    await wait(()=>q('[data-curve]')?.dataset.curve==='77');
    if(step==='queen')await click('#analytical34');
    else{
      q('.mor-panel').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
      await wait(()=>q('[aria-label="Options"]'));
      const button=[...root().querySelectorAll('.mor-popup button')].find(el=>el.textContent.includes('Analytical Inference'));
      button.click();
    }
    await wait(()=>q('#inference34 [data-pair="2"]'));
    const grab=(key,selector='')=>+q(selector+' [data-'+key+']').getAttribute('data-'+key);
    const summary={i:grab('observed'),expected:grab('expected'),c:grab('geary'),meanGap:grab('gap'),smooth:grab('curve')};
    for(const model of ['normal','random']){
      const tr='[data-null-model="'+model+'"]';
      summary[model]={z:grab('z',tr),twoSided:grab('p',tr)};
    }
    return summary;
  }
  const revision=root().dataset.revision;
  await click('[data-pair="'+step+'"]');
  await wait(()=>+root().dataset.count===2&&root().dataset.revision!==revision);
  return q('[data-pair="'+step+'"]').innerText.split(' → ').sort();
}
async function visitInference34(h){
  await h.load('ChicagoCCA',77);
  await h.open('moran','Space');
  const out={passed:true,queen:await h.study(inference34,'queen'),pairs:[]};
  for(const k of [0,1]){
    const labels=await h.study(inference34,k),keys=await h.selected(2);
    if(labels.join()!==keys.join())throw Error('Linked pair '+keys+' vs '+labels);
    out.pairs.push(keys);
    if(!k)await h.capture('analytical');
  }
  out.rook=await h.study(inference34,'rook');
  await h.close();
  return out;
}
module.exports={visitInference34,inference34};
