// Result → existing numeric field. Use ASSIGN for 2010 over the 2020
// population, with a required preview and in-session undo.
async function driveReplacementReview(step){
  const q=s=>document.querySelector(s),tick=()=>new Promise(r=>setTimeout(r,25));
  const body=()=>q('tbody[data-epoch]');
  async function wait(ok){
    for(let i=0;i<780;i++){if(ok())return;await tick();}
    throw Error(step+' '+ok+' '+q('[role=alert]')?.innerText+' '+document.body.innerText.slice(-180));
  }
  async function click(s){
    await wait(()=>q(s)&&!q(s).disabled);
    const el=q(s);el.scrollIntoView({block:'nearest'});el.click();await tick();
  }
  async function set(s,value){
    await wait(()=>q(s)?.matches(':enabled'));
    const el=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));await tick();
    if(q(s)?.value!==value)throw Error('Wrong '+s);
  }
  const ready=()=>body()?.rows.length===77&&body().closest('table').ariaBusy==='false';
  const cells=()=>{
    const i=q('button[data-column=TOT_POP]').closest('th').dataset.fieldIndex;
    return Array.from(body().rows,r=>[r.dataset.key,Number(r.querySelector('td[data-cell-index="'+i+'"]').title)]);
  };
  if(step==='prepare'){
    await wait(ready);
    const before=cells();
    await click('#calculator-toggle');
    await wait(()=>q('#tools-ready[data-ready=true]'));
    await set('#calc-target','area_num_1');
    await click('#calc-univariate');
    await set('#calc-operation','assign');
    await set('#calc-x','2010_POP');
    await click('#tools-preview');
    await wait(()=>q('.tool-error')?.textContent.includes('row identifiers'));
    const protectedKey=!!q('#tools-apply:disabled')&&!q('#calc-confirm');
    await set('#calc-target','TOT_POP');
    await click('#tools-preview');
    await wait(()=>q('#calc-confirm')&&q('[data-preview]')?.rows.length===77);
    const review=q('#calc-review').dataset;
    const counts=['changed','cleared','filled','missing'].map(k=>+review[k]);
    const preview=Array.from(q('[data-preview]').rows,r=>[r.dataset.key,
      Number(r.querySelector('[data-previous]').textContent),Number(r.cells[1].textContent)]);
    await click('[data-preview] tr[data-key="35"]');
    await wait(()=>q('[data-preview] tr[data-key="35"]').ariaSelected==='true');
    await set('#calc-confirm','tot_pop');
    const wrongCase=!!q('#tools-apply:disabled');
    await set('#calc-confirm','TOT_POP');
    await wait(()=>q('#tools-apply:enabled'));
    await click('#tools-preview');
    await wait(()=>q('#calc-confirm')?.value===''&&q('#tools-apply:disabled'));
    await set('#calc-confirm','TOT_POP');
    await wait(()=>q('#tools-apply:enabled'));
    q('#calc-review').scrollIntoView({block:'start'});
    return {before,protectedKey,counts,preview,wrongCase,confirmed:q('#calc-confirm').value};
  }
  if(step==='replace'){
    await click('#tools-apply');
    await wait(()=>ready()&&body().rows[0].ariaSelected==='true');
    return {changed:cells()};
  }
  if(step==='recover'){
    await click('#calculator-toggle');
    await wait(()=>q('#tools-ready[data-ready=true]')&&q('#calc-undo'));
    return q('#calc-undo').textContent;
  }
  if(step==='undo'){
    await click('#calc-undo');
    await wait(()=>ready()&&body().rows[0].ariaSelected==='true');
    const restored=cells();
    await click('#calculator-toggle');
    await wait(()=>q('#tools-ready[data-ready=true]'));
    const cleared=!q('#calc-undo');
    await click('#tools-close');
    await wait(ready);
    return {restored,cleared};
  }
}
async function visitConfirmReplacement(h){
  await h.load('ChicagoCCA',77);
  const controls=await h.table(driveReplacementReview,'prepare');
  const selected=await h.selected(1);
  await h.capture('review');
  const assigned=await h.table(driveReplacementReview,'replace');
  const during=await h.selected(1);
  assigned.undo=await h.table(driveReplacementReview,'recover');
  await h.capture('recover');
  const after=await h.table(driveReplacementReview,'undo');
  const retained=await h.selected(1);
  return {passed:true,controls,selected,assigned,during,after,retained};
}
module.exports={visitConfirmReplacement};
