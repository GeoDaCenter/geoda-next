async function exerciseDistancePlots(view,maximum){
  const q=s=>document.querySelector('.pairs23 '+s);
  const all=s=>Array.from(document.querySelectorAll('.pairs23 '+s));
  const tick=()=>new Promise(r=>setTimeout(r,20));
  async function wait(fn,label){
    for(let i=0;i<700;i++){
      const alert=q('[role=alert]');
      if(alert)throw Error(view+' '+alert.innerText);
      if(fn())return;
      await tick();
    }
    throw Error(view+' waiting for '+label+' '+q('article')?.innerText.slice(-160));
  }
  async function input(label,value){
    const el=q('[aria-label="'+label+'"]');
    if(!el)throw Error(label);
    if(el.type==='checkbox')el.click();
    else if(el.multiple){
      for(const option of el.options)option.selected=value.includes(option.value);
      el.dispatchEvent(new Event('change',{bubbles:true}));
    }else{
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,String(value));
      el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
    }
    await tick();
  }
  const run=async n=>{
    q('button[type=submit]').click();
    await wait(()=>Number(q('[data-pairs]')?.dataset.pairs)===n,'pair total '+n);
  };
  const initial=async ()=>{
    const flag=all('label').find(l=>l.textContent==='Max Distance').querySelector('input');
    if(!flag.checked){flag.click();await tick()}
    const half=all('label').find(l=>l.textContent==='Half of maximum distance').querySelector('input');
    if(half.checked){half.click();await tick()}
    await input('Distance cutoff','150000');
  };
  const pointer=(el,event,x,y)=>{
    // The reference brush is expressed against the largest observed distance.
    // The live X axis now spans the entire requested cutoff.
    const axis=view==='scatter'?61+(x-61)*maximum/Number(el.dataset.xBound):x;
    const p=new DOMPoint(axis,y).matrixTransform(q('svg').getScreenCTM());
    el.dispatchEvent(new PointerEvent('pointer'+event,{pointerId:11,button:0,buttons:event==='up'?0:1,
         bubbles:true,clientX:p.x,clientY:p.y}));
  };
  await wait(()=>q('button[type=submit]:enabled'),'form');
  const fixed=v=>+Number(v).toFixed(6);
  if(view==='correlogram'){
    const row=()=>({first:fixed(q('[data-bin="0"]').dataset.value),
      count:+q('[data-pairs]').dataset.pairs,last:+all('[data-bin]').at(-1).dataset.count,range:fixed(q('[data-range]').dataset.range)});
    await run(33930);
    const full=row();
    await initial();await run(6579);
    const cut=row();
    await input('Number of Bins',15);await run(6579);
    const fine=row();
    q('svg').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await wait(()=>q('[data-submenu=View]'),'context menu');
    q('[data-submenu=View]').click();await tick();
    q('.lisa-actions div:not([hidden]) .pair-flag input').click();
    await wait(()=>all('tbody tr').length===15,'statistics');
    const last=q('[data-bin="14"] rect');
    for(const e of ['down','up'])pointer(last,e,659,320);
    await wait(()=>+q('[data-bin="14"]').dataset.linked===228,'last bin links');
    return {full,cut,fine};
  }
  const curve=()=>JSON.parse(q('[data-fit]').dataset.fit).map(p=>fixed(p[1]));
  await initial();await run(6579);
  const gaussian=curve();
  await input('Span','.5');await input('Degree',1);await run(6579);
  const linear=curve();
  await input('Degree',2);await input('Family','symmetric');await run(6579);
  const robust=curve();
  await input('Family','gaussian');await input('Span','.75');
  q('[data-candidate][value=TE_IN_16]').click();await tick();await run(6579);
  const both=curve();
  for(const name of ['View','Axis Option']){
    q('svg').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await tick();q('[data-submenu="'+name+'"]').click();await tick();
    q('.lisa-actions div:not([hidden]) .pair-flag input').click();await tick();
  }
  const svg=q('svg.pair-chart');
  for(const [ev,x,y] of [['down',121,233],['move',160,277],['up',160,277]])pointer(svg,ev,x,y);
  await wait(()=>q('[data-brush=held]'),'retained rectangle');
  const count=()=>+document.querySelector('[data-study="distanceScatter"]').dataset.count;
  const painted=()=>+svg.dataset.highlighted;
  await wait(()=>count()>0&&count()<228,'scatter selection');
  const first=count();
  for(const [ev,x,y] of [['down',140,251],['move',213,240],['up',213,240]])pointer(svg,ev,x,y);
  await wait(()=>count()!==first&&count()>0&&q('[data-brush=held]'),'moving brush');
  return {gaussian,linear,robust,both,first,selected:count(),painted:painted()};
}

async function visitDistancePlots(h){
  await h.load('ItalyBanks',261);
  await h.open('spatialCorrelogram','Space');
  const corr=await h.study(exerciseDistancePlots,'correlogram');
  const ids=await h.selected(228);
  await h.capture('correlogram');
  await h.close();
  await h.open('distanceScatter','Space');
  const maximum=require('../reference/distance-plots.json').curves.both.witness.at(-1)[2];
  const scatter=await h.study(exerciseDistancePlots,'scatter',maximum);
  const selected=await h.selected(scatter.selected);
  await h.capture('loess');
  await h.close();
  return {corr,ids,scatter,selected};
}
module.exports={visitDistancePlots};
