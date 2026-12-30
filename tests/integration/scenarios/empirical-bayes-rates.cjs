const {readCalculatedFields}=require('./field-calculator.cjs');
const {exerciseMultivariateMoran}=require('../multivariate-moran-ui.cjs');

async function inspectEmpiricalBayesRates(step){
  const root=()=>document.querySelector('[data-study="moranEB"]');
  const q=s=>root()?.querySelector(s);
  const all=s=>Array.from(root()?.querySelectorAll(s)||[]);
  const tick=()=>new Promise(r=>setTimeout(r,20));
  async function wait(fn){
    for(let i=0;i<900;i++){
      const error=q('[role=alert]');
      if(error)throw Error(error.textContent);
      if(fn())return;
      await tick();
    }
    throw Error('Oaxaca '+step+' '+fn+' '+root()?.innerText.slice(-260));
  }
  async function click(s){
    await wait(()=>q(s)?.matches(':enabled'));
    q(s).scrollIntoView({block:'nearest'});
    q(s).click();await tick();
  }
  async function choose(s,v){
    await wait(()=>q(s)?.matches(':enabled'));
    q(s).value=v;
    q(s).dispatchEvent(new Event('change',{bubbles:true}));await tick();
    if(q(s).value!==v)throw Error('Cannot select '+v);
  }
  const header=label=>'[data-rate132="'+label+'"]';
  if(step==='negative'||step==='positive'){
    if(step==='negative'){
      await choose('#moran24-variable-0','PHH20');
      await choose('#moran24-variable-1','PTOT20');
      await choose('#moran23-weights','');
      await click('#moran23-run');
    }
    await click('#rates132');
    await wait(()=>all('.rates132 canvas[role=img][data-axes][data-renderer=webgpu]').length===2);
    const pair=all('[data-summary132]').map(e=>({
      label:e.dataset.rate132,...JSON.parse(e.dataset.summary132),
      i:+e.querySelector('[data-moran-i]').dataset.moranI,
      renderer:e.querySelector('canvas[role=img]').dataset.renderer
    }));
    return {pair,...JSON.parse(q('.rates132').dataset.moments132),
      truncated:!!q('[data-truncated132]'),changed:+q('#changed132').innerText.split('·')[1]};
  }
  if(step==='save'){
    await click('#moran23-done');
    await click('#moran23-save');
    const names=all('.mor-popup input[type=text]').map(el=>el.value);
    if(names.join()!=='MORAN_STD,MORAN_LAG,MORAN_EB')throw Error('Save EB results '+names);
    return names;
  }
  if(step==='commit'){q('#moran23-apply').click();return true}
  if(step==='changed'){
    const n=+q('#changed132').innerText.split('·')[1];
    await click('#changed132');
    await wait(()=>+root().dataset.count===n);
    return n;
  }
  const n=JSON.parse(q(header(step)).dataset.summary132).high;
  const canvas=q(header(step)+' canvas[role=img]');
  canvas.scrollIntoView({block:'nearest'});
  await tick();
  const r=canvas.getBoundingClientRect();
  const {x,y,w,h,dx,dy}=JSON.parse(canvas.dataset.axes);
  const point=(type,a,b)=>canvas.dispatchEvent(new PointerEvent('pointer'+type,{
    pointerId:132,button:0,bubbles:true,
    clientX:r.left+x+w*(a-dx[0])/(dx[1]-dx[0]),
    clientY:r.top+y+h*(dy[1]-b)/(dy[1]-dy[0])}));
  point('down',0,0);
  point('move',dx[1],dy[1]);
  point('up',dx[1],dy[1]);
  await wait(()=>+root().dataset.count===n&&q('[data-sample132]'));
  return n;
}

async function visitEmpiricalBayesRates(h){
  await h.load('Oaxaca',570);
  const out={passed:true};
  await h.open('moranEB','Space');
  out.negative=await h.study(inspectEmpiricalBayesRates,'negative');
  await h.capture('variance');
  await h.close();
  await h.open('moranEB','Space');
  out.moran=await h.study(exerciseMultivariateMoran,'moranEB',156);
  out.positive=await h.study(inspectEmpiricalBayesRates,'positive');
  for(const step of ['raw','eb','changed'])out[step]=await h.selected(await h.study(inspectEmpiricalBayesRates,step));
  await h.capture('comparison');
  out.names=await h.study(inspectEmpiricalBayesRates,'save');
  await h.capture('eb-fields');
  await h.study(inspectEmpiricalBayesRates,'commit');
  out.table=await h.table(readCalculatedFields,out.names,570);
  await h.closeAfterSave();
  return out;
}
module.exports={visitEmpiricalBayesRates};
