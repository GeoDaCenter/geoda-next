const {exerciseScatterMatrix}=require('../scatter-plot-matrix.cjs');
async function compareCorrelations(step){
  const root=()=>document.querySelector('[data-study=matrix]');
  const q=s=>root()?.querySelector(s);
  const stats=()=>JSON.parse(root()?.dataset.numbers||'null');
  const tick=()=>new Promise(resolve=>setTimeout(resolve,20));
  async function wait(test){
    for(let n=0;n<550;n++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').textContent);
      if(test())return;
      await tick();
    }
    throw Error(step+' '+test+' '+root()?.textContent.slice(-270));
  }
  async function set(s,v){
    const el=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
    await tick();
  }
  async function standard(value){
    q('canvas').dispatchEvent(new MouseEvent('contextmenu',{button:2,bubbles:true,cancelable:true}));
    await wait(()=>q('.lisa-actions:not([hidden])'));
    q('[data-submenu=Data]').click();
    await wait(()=>q('[data-back]'));
    q('[data-standardize="'+value+'"]').click();
    window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));
  }
  const read=()=>({pair:q('[data-pair110]').dataset.pair110,
    slope:+q('[data-slope110]').dataset.slope110,back:+q('[data-back110]').dataset.back110});
  if(step==='range'){
    await standard(false);
    await wait(()=>stats()?.standard===false);
    q('[data-estimates110]').click();
    await wait(()=>q('[data-cell110="1-0"]'));
    q('[data-cell110="1-0"]').click();
    await set('[aria-label="Lower X"]','35');
    await set('[aria-label="Upper X"]','31');
    const blocked=q('[data-brush110]').disabled;
    await set('[aria-label="Upper X"]','77.3');
    q('[data-brush110]').click();
    await wait(()=>q('[data-regimes110="206"]')&&stats()?.pairs.every(p=>p.marked===206));
    return {...read(),blocked,p:+q('[data-prob110]').dataset.prob110,chow:+q('[data-chow110]').dataset.chow110,
      pairs:stats().pairs};
  }
  if(step==='swap'){
    q('[data-swap110]').click();
    await wait(()=>q('[data-pair110="0-1"]')&&q('[data-brush110]').disabled);
    return read();
  }
  await standard(true);
  await wait(()=>stats()?.standard&&q('[data-pair110="0-1"]'));
  const first=read();
  q('[data-cell110="1-2"]').click();
  await tick();
  const weak=read();
  q('[data-cell110="3-0"]').click();
  await tick();
  return {first,weak,altitude:read()};
}
async function visitPairedCorrelation(h){
  await h.load('Oaxaca',570);
  await h.open('matrix','Explore');
  const {raw,correlations}=await h.study(exerciseScatterMatrix);
  await h.selected(12);
  const range=await h.study(compareCorrelations,'range');
  const keys=await h.selected(206);
  await h.capture('paired');
  const reverse=await h.study(compareCorrelations,'swap');
  const standard=await h.study(compareCorrelations,'standard');
  const retained=await h.selected(206);
  await h.capture('correlation');
  await h.close();
  return {passed:true,raw,correlations,range,keys,reverse,standard,retained};
}
module.exports={visitPairedCorrelation};
