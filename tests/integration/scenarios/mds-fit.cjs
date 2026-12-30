async function inspectMdsFit(step){
  const q=s=>document.querySelector(s);
  const tick=()=>new Promise(resolve=>setTimeout(resolve,20));
  async function wait(test){
    for(let i=0;i<1000;i++){
      const error=q('[data-study="mds"] [role=alert]')?.textContent;
      if(error)throw Error(step+' '+error);
      if(test())return;
      await tick();
    }
    throw Error(step+' '+test+' '+document.body.innerText.slice(-170));
  }
  async function set(s,v){
    await wait(()=>q(s)?.matches(':enabled'));
    const el=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,String(v));
    el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
    await tick();
    if(q(s).value!==String(v))throw Error(s+' '+q(s).value);
  }
  async function click(s){
    await wait(()=>q(s)?.matches(':enabled'));
    q(s).click();
    await tick();
  }
  const trace=()=>JSON.parse(q('[data-trace66]').dataset.trace66);
  const pair=()=>JSON.parse(q('[data-pair66]').dataset.pair66);
  const output=()=>Array.from(q('.fit66 .stats66').querySelectorAll('b'),el=>+el.title);
  if(step==='power'){
    await wait(()=>q('[data-study-example]'),'textbook fields');
    q('[data-study-example]').click();
    await wait(()=>q('[data-variable]'),'selected fields');
    await set('[data-mds-method]','classic');
    await click('[data-mds-power]');
    await click('[data-fit66]');
    await click('.atool form button[type=submit]');
    await wait(()=>q('[data-mds-close]'),'coordinate prompt');
    q('[data-mds-close]').click();
    await wait(()=>q('[data-trace66]'));
    const one=trace(),axis1=output();
    await set('[data-axis66]',1);
    const two=trace(),axis2=output();
    await click('[data-first66]');
    const first=trace();
    await click('[data-last66]');
    await set('[data-row66="0"]',2);
    await set('[data-row66="1"]',8);
    await click('[data-pick66]');
    await wait(()=>q('[data-study=mds]').dataset.count==='2');
    q('.fit66').scrollIntoView({block:'center'});
    return {one,two,first,axis1,axis2,chosen:pair()};
  }
  await set('[data-mds-method]','smacof');
  await set('[data-mds-distance]',step);
  await click('.atool form button[type=submit]');
    await wait(()=>q('[data-mds-close]'),'coordinate prompt');
    q('[data-mds-close]').click();
  await wait(()=>q('[data-trace66]'));
  await click('[data-read66]');
  const last=trace(),chosen=pair();
  await click('[data-first66]');
  const first=trace();
  await set('[data-step66]',25);
  const intermediate=trace();
  await set('[data-row66="0"]',0);
  const invalid=q('[data-pick66]').disabled&&!q('[data-pair66]')&&!!q('.fit66 [role=alert]');
  q('[data-read66]').click();
  await tick();
  q('.fit66').scrollIntoView({block:'center'});
  return {last,first,intermediate,chosen,invalid,recovered:pair()};
}
async function visitMdsFit(h){
  await h.load('ItalyBanks',261);
  await h.open('mds','Clusters');
  const power=await h.study(inspectMdsFit,'power');
  const keys=await h.selected(2);
  await h.capture('gram');
  const euclidean=await h.study(inspectMdsFit,'euclidean');
  await h.capture('majorize');
  const manhattan=await h.study(inspectMdsFit,'manhattan');
  return {passed:true,power,keys,euclidean,manhattan,after:await h.selected(2)};
}
module.exports={visitMdsFit};
