const {selectMapAxes}=require('./thematic-maps.cjs');
const {readCalculatedFields}=require('./field-calculator.cjs');

async function inspectHistogramTopology(step,n) {
  const root=()=>document.querySelector(step==='bins'?'.wm22[data-standalone=histogram]':'.wm22:not([data-standalone])')?.closest('[data-study="weights22"]');
  const q=s=>root()?.querySelector(s);
  const all=s=>Array.from(root()?.querySelectorAll(s)||[]);
  const tick=()=>new Promise(r=>setTimeout(r,20));
  async function wait(test){
    for(let i=0;i<1000;i++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').innerText);
      if(test())return;
      await tick();
    }
    throw Error(step+' '+test+' '+root()?.textContent.slice(-200));
  }
  async function click(id){
    await wait(()=>q(id)?.matches(':enabled'));
    q(id).scrollIntoView({block:'nearest'});
    q(id).click();await tick();
  }
  async function set(id,v){
    await wait(()=>q(id)?.matches(':enabled'));
    const el=q(id);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
    await tick();
    if(q(id)?.value!==v)throw Error('Set '+id);
  }
  const chart=k=>'[data-chart108="'+k+'"] ';
  const bins=k=>all(chart(k)+'[data-degree]').map(el=>[+el.dataset.degree,+el.dataset.n,+el.dataset.selected]);
  const single=()=>({active:q('.wm22').dataset.active,preview:q('.wm22').dataset.preview,
    tolerance:+q('[data-precision108]').dataset.precision108,bins:bins('queen')});
  if(step==='start'){
    if(!q('#weights22-id'))await click('#weights22-new');
    await set('#weights22-id','code7');
    await click('#weights22-queen');
    await set('#weights22-name','ceara_q');
    await click('#weights22-create');
    await wait(()=>q('.wm22')?.dataset.active==='ceara_q'&&q('[data-precision108]')&&q('#weights22-new:enabled'));
    await click('#weights22-histogram');
    return single();
  }
  if(step==='bins'){
    await wait(()=>q('[data-degree="13"]'));
    return bins('queen');
  }
  if(step==='preview'){
    await click('#weights22-new');
    await click('#precision108-suggest');
    await wait(()=>+q('[data-precision108]')?.dataset.precision108>0&&q('#precision108-exact:enabled'));
    const suggested=single();
    await click('#precision108-exact');
    await wait(()=>q('[data-precision108]')?.dataset.precision108==='0'&&q('#precision108-exact:enabled')&&bins('queen').length);
    const exact=single();
    await click('#stats108');
    await click('#compare108');
    await wait(()=>all('[data-stats108]').length===2&&q('[data-pair108]')==null);
    return {suggested,exact,stats:all('[data-stats108]').map(el=>JSON.parse(el.dataset.stats108))};
  }
  if(step==='save'){
    q(chart('rook')+'svg').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await wait(()=>q('.lisa-actions:not([hidden]) [data-save-connectivity]'));
    q('[data-save-connectivity]').click();
    await set('#weights22-count-field','RookN');
    await wait(()=>q('#weights22-save-count:enabled'));
    q('#weights22-save-count').click();
    return true;
  }
  if(step==='six'||step==='largest'){
    const el=q(chart('queen')+'[data-degree="'+(step==='six'?6:13)+'"] rect');
    if(step==='six'){
      el.scrollIntoView({block:'nearest'});
      const r=el.getBoundingClientRect();
      for(const type of ['pointerdown','pointerup'])
        el.dispatchEvent(new PointerEvent(type,{pointerId:108,bubbles:true,button:0,buttons:type==='pointerup'?0:1,
          clientX:r.x+r.width/2,clientY:r.y+r.height/2}));
    }else{
      el.focus();el.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
    }
  }else if(step==='pair')await click('[data-pair108="4 / 6"]');
  else if(step==='different')await click('#diff108');
  else if(step==='sparse')await click(chart('rook')+'[data-sparse108]');
  else throw Error(step);
  await wait(()=>+root().dataset.count===n&&['rook','queen'].every(k=>bins(k).reduce((s,b)=>s+b[2],0)===n));
  return {rook:bins('rook'),queen:bins('queen'),pairs:Object.fromEntries(all('[data-pair108]').map(el=>
    [el.dataset.pair108,+el.dataset.count])),active:q('.wm22').dataset.active};
}

async function visitHistogramComparison(h){
  await h.load('Ceara',184);
  // The default health rate has missing values. Use the complete axes
  // from the same Ceará linkage exercise when checking histogram totals.
  await h.toolbar(selectMapAxes);
  await h.open('weights22','Tools');
  const zero=await h.study(inspectHistogramTopology,'start');
  zero.bins=await h.connectivity('histogram','ceara_q',inspectHistogramTopology,'bins');
  const start={zero,...await h.study(inspectHistogramTopology,'preview')};
  const result={passed:true,start};
  for(const [step,n] of [['six',36],['pair',2],['different',57],['sparse',1],['largest',2]]){
    result[step]={...await h.study(inspectHistogramTopology,step,n),keys:await h.selected(n)};
    if(step==='six')await h.capture('linked-histograms');
    if(step==='sparse')await h.capture('sparse');
  }
  await h.study(inspectHistogramTopology,'save');
  result.rows=await h.table(readCalculatedFields,['RookN'],184);
  result.keys=await h.selected(2);
  await h.closeAfterSave();
  return result;
}
module.exports={visitHistogramComparison};
