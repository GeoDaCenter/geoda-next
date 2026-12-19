const {exerciseHistogram19,exerciseBox19}=require('./distribution19.cjs');

async function scatter(step){
  const q=s=>document.querySelector('.s19 '+s);
  const root=()=>document.querySelector('[data-study="SCATTER"]');
  const model=()=>JSON.parse(root()?.dataset.numbers||'null');
  const canvas=()=>q('canvas[data-layer=fallback]');
  async function wait(fn,label){
    for(let t=0;t<450;t++){
      if(fn())return;
      if(q('[role=alert]'))throw Error(q('[role=alert]').textContent);
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error('Scatter '+label+' '+document.body.innerText.slice(-490));
  }
  function menu(){
    canvas().dispatchEvent(new MouseEvent('contextmenu',{button:2,bubbles:true,cancelable:true}));
  }
  const toggle=label=>{
    const control=Array.from(q('.s19-options').querySelectorAll('label')).find(el=>el.textContent===label);
    if(!control)throw Error('Missing '+label);
    control.querySelector('input').click();
  };
  const check=async n=>{
    await wait(()=>+canvas()?.dataset.selected===n&&model()?.marked===n&&
      +q('tr[data-regime=Selected] td')?.textContent===n,'selection '+n);
  };
  if(step==='z'){
    menu();
    await wait(()=>q('.s19-options'),'context menu');
    toggle('Standardized Data');
    await wait(()=>Math.abs(model()?.full?.slope.value-.301)<.0005,'correlation');
    toggle('Show LOWESS Smoother');
    await wait(()=>+document.querySelector('.s19').dataset.curve===570,'smoother');
    q('.s19-options header button').click();
    await check(272);
    return {r:+model().full.slope.value.toFixed(6),n:model().n,curve:+document.querySelector('.s19').dataset.curve};
  }
  await wait(()=>canvas()?.dataset.axes,'axes');
  if(step==='regimes'){
    for(const [axis,field] of [['X','ppov_20'],['Y','pfood_20']]){
      const sel=q('select[aria-label="Scatter Plot '+axis+'"]');
      sel.value=field;
      sel.dispatchEvent(new Event('change',{bubbles:true}));
      await wait(()=>canvas()?.dataset.axes&&canvas().getAttribute('aria-label').includes(field),field);
    }
    await wait(()=>Math.abs(model()?.full?.slope.value-.24251)<1e-5&&canvas()?.dataset.renderer==='webgpu','fit');
  }
  const el=canvas(),rect=el.getBoundingClientRect(),axes=JSON.parse(el.dataset.axes);
  const {x,y,w,h,dx,dy}=axes;
  function point(action,a,b){
    el.dispatchEvent(new PointerEvent('pointer'+action,{pointerId:41,button:0,bubbles:true,
      clientX:rect.left+x+w*(a-dx[0])/(dx[1]-dx[0]), clientY:rect.top+y+h*(dy[1]-b)/(dy[1]-dy[0])}));
  }
  if(step==='move'){
    if(!el.dataset.brush)throw Error('No retained brush');
    point('down',55,19);
    point('move',62,19);
    await check(272);
    point('up',62,19);
    await check(272);
    return +el.dataset.selected;
  }
  point('down',35.05,66);
  point('move',77.35,-.5);
  await check(206);
  point('up',77.35,-.5);
  await check(206);
  if(!el.dataset.brush||!q('[data-chow]').textContent.includes('3.2539'))throw Error('Regime fit');
  return {renderer:el.dataset.renderer,counts:['All','Selected','Unselected'].map(k=>+q('tr[data-regime='+k+'] td').textContent),
    chow:q('[data-chow]').textContent, p:+q('tr[data-regime=Selected] td:last-child').textContent};
}
async function visit20(h){
  await h.load('Oaxaca',570);
  const r={passed:true};
  await h.open('HISTOGRAM','Explore');
  r.histogram=await h.study(exerciseHistogram19);
  r.ordinal=await h.selected(99);
  await h.capture('histogram');
  await h.close();
  await h.open('box','Explore');
  for(const hinge of [1.5,3]){
    const b=await h.study(exerciseBox19,hinge);
    r['box'+hinge]={...b,keys:await h.selected(b.selected)};
  }
  await h.capture('box');
  await h.close();
  await h.open('SCATTER','Explore');
  r.regimes=await h.study(scatter,'regimes');
  r.selected=await h.selected(206);
  await h.capture('regimes');
  r.move=await h.study(scatter,'move');
  r.moved=await h.selected(272);
  r.z=await h.study(scatter,'z');
  await h.capture('smooth');
  await h.close();
  return r;
}
module.exports={visit20};
