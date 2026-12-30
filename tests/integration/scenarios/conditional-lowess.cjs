// Vol. I, Figures 8.15–16. Use the same dialog and controls as a student.
async function driveConditionalLowess(step){
  const root=()=>document.querySelector('[data-study=conditional]');
  const q=s=>root()?.querySelector(s);
  const all=s=>Array.from(root()?.querySelectorAll(s)||[]);
  const stats=()=>JSON.parse(root()?.dataset.numbers||'null');
  const tick=()=>new Promise(resolve=>setTimeout(resolve,20));
  const modal='[data-variables40=conditional][open]';
  const variable=i=>'[data-variable="'+i+'"]';
  const counts=()=>all('[data-panel]').map(e=>+e.dataset.count);
  const fits=()=>all('[data-panel]').map(e=>[+e.dataset.slope,+e.dataset.prob]);
  const ready=n=>q('.m20[aria-busy=false]')&&counts().length===n&&stats()?.panels.length===n;
  async function wait(test){
    for(let i=0;i<550;i++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').textContent);
      if(test())return;
      await tick();
    }
    throw Error(step+' '+test+' '+root()?.innerText.slice(-360));
  }
  async function click(selector){
    await wait(()=>q(selector)?.matches(':enabled'));
    q(selector).click();
    await tick();
  }
  async function set(selector,value){
    const element=q(selector);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element),'value').set.call(element,value);
    element.dispatchEvent(new Event(element.tagName==='INPUT'?'input':'change',{bubbles:true}));
    await tick();
  }
  if(step==='setup'){
    await wait(()=>q(modal));
    const labels=all('[data-variable]').map(el=>el.getAttribute('aria-label'));
    await set(variable(0),'');
    await set(variable(1),'');
    const blocked=q('[data-variable-ok]').disabled;
    await click('[data-variable-sort]');
    for(const [i,v] of ['pch12','ALTID','peduc_20','pfood_20'].entries())await set(variable(i),v);
    return {labels,blocked,choices:all('[data-variable]').map(el=>el.value)};
  }
  if(step==='cells'){
    await click('[data-variable-ok]');
    await wait(()=>ready(9));
    const tied=counts();
    await click('[data-multi-options]');
    await click('[data-submenu="Horizontal Bins Breaks"]');
    await set('select[aria-label="Horizontal Bins Breaks"]','unique');
    await wait(()=>ready(6));
    const before=fits();
    await click('[data-back]');
    await click('[data-submenu=Smoother]');
    await click('[data-lowess112=menu]');
    await click('[data-multi-options]');
    await wait(()=>ready(6)&&stats()?.smoother?.span===.2);
    return {tied,before,counts:counts(),...stats()};
  }
  if(step==='mark'){
    await click('[data-panel="1"]');
    await wait(()=>root().dataset.count==='81'&&q('canvas[data-layer=fallback]')?.dataset.selected==='81');
    return {fits:fits(),...stats()};
  }
  if(step==='edit'){
    q('.m20').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await click('[data-submenu=Smoother]');
    await wait(()=>q('[data-lowess112=menu]')?.checked);
    await set('[data-lowess-param=span]',0);
    const blocked=q('#lowess112-apply').disabled;
    await set('[data-lowess-param=span]',.6);
    await set('[data-lowess-param=iterations]',2);
    await set('[data-lowess-param=delta]',.12);
    await click('#lowess112-apply');
    await wait(()=>ready(6)&&stats()?.smoother?.span===.6);
    return {blocked,fits:fits(),...stats()};
  }
  await click('#lowess112-reset');
  await wait(()=>ready(6)&&stats()?.smoother?.span===.2);
  const reset=stats();
  await click('[data-lowess112=menu]');
  await wait(()=>ready(6)&&!stats()?.smoother);
  await click('[data-multi-options]');
  await click('[data-plot-variables]');
  await set(variable(1),'');
  await click('[data-variable-ok]');
  await wait(()=>ready(2));
  const horizontal=counts();
  await click('[data-plot-variables]');
  await set(variable(0),'');
  await set(variable(1),'ALTID');
  await click('[data-variable-ok]');
  await wait(()=>ready(3));
  const vertical=counts();
  await click('[data-plot-variables]');
  await set(variable(2),'ALTID');
  q(modal).dispatchEvent(new Event('cancel',{cancelable:true}));
  await wait(()=>!q(modal)&&ready(3));
  return {reset,horizontal,vertical,cancelled:stats().fields[0],linked:+root().dataset.count};
}

async function visitConditionalLowess(h){
  await h.load('Oaxaca',570);
  await h.open('conditional-scatter','Explore');
  const dialog=await h.study(driveConditionalLowess,'setup');
  await h.capture('conditions');
  const cells=await h.study(driveConditionalLowess,'cells');
  const marked=await h.study(driveConditionalLowess,'mark');
  const keys=await h.selected(81);
  await h.capture('lowess-cells');
  const edited=await h.study(driveConditionalLowess,'edit');
  await h.capture('lowess-options');
  const axes=await h.study(driveConditionalLowess,'axes');
  const preserved=await h.selected(81);
  await h.close();
  return {passed:true,dialog,cells,marked,edited,keys,axes,preserved};
}
module.exports={visitConditionalLowess};
