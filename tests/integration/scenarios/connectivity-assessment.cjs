const {selectMapAxes}=require('./thematic-maps.cjs');

async function inspectConnectivityAssessment(task){
  const root=()=>document.querySelector('[data-study=scmeans]');
  const q=s=>root()?.querySelector(s);
  const all=s=>Array.from(root()?.querySelectorAll(s)||[]);
  const tick=()=>new Promise(resolve=>setTimeout(resolve,20));
  async function wait(test,label){
    for(let i=0;i<1100;i++){
      const error=q('[role=alert]')?.textContent;
      if(error)throw Error(task+' · '+error);
      if(test())return;
      await tick();
    }
    throw Error(task+' · '+label+' '+root()?.innerText.slice(-180));
  }
  async function click(s){
    await wait(()=>q(s)&&!q(s).disabled,s);
    q(s).click();
    await tick();
  }
  async function set(s,v){
    await wait(()=>q(s)&&!q(s).disabled,s);
    const input=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input),'value').set.call(input,v);
    input.dispatchEvent(new Event(input.tagName==='SELECT'?'change':'input',{bubbles:true}));
    await tick();
    await wait(()=>q(s)?.value===v,s+' '+v);
  }
  const ratio=()=>Number(q('[data-region-ratio]')?.textContent);
  const brush=n=>wait(()=>+root().dataset.count===n&&all('[data-regions] [data-selected="true"]').length===n,'brush '+n);
  const slider='input[aria-label="Weighting slider"]';
  const weight='[data-regional-setting=weight]';
  async function show(value,field){
    await set(field,value);
    await click('button[type=submit]');
    await wait(()=>q('[data-auto-weight]')&&all('[data-slot]').length===184,'weighted run');
    return {fit:ratio(),weight:+q('[data-auto-weight]').textContent,slider:+q(slider).value,fields:all('article table').at(-1).querySelector('thead tr').children.length-4};
  }
  if(task==='manual'){
    await click('[data-centroids]');
    const quarter=await show('0.25',slider);
    const fraction=await show('0.29',weight);
    await set('[data-regional-setting=mode]','include');
    await click('button[type=submit]');
    await wait(()=>q('[data-region-ratio]'),'augmented fit');
    return {quarter,fraction,augmented:ratio()};
  }
  if(task==='optimize'){
    await click('[data-centroids]');
    await click('[data-assess]');
    await click('[data-optimize]');
    await wait(()=>q('[data-assessment=w89]'),'bisection');
    const metrics=Object.fromEntries(all('[data-evaluation]').map(el=>[el.dataset.evaluation,Array.from(el.querySelectorAll('td'),td=>Number(td.textContent))]));
    q('[data-assessment]').scrollIntoView({block:'start'});
    return {mid:+q(weight).value,slider:+q(slider).value,fit:ratio(),metrics};
  }
  if(task==='fragment'){
    await click('[data-assessment] summary');
    const weights=all('[data-weight-step]').map(b=>+b.textContent);
    await click('[data-weight-step="7"]');
    await click('[data-fragment="10-0"]');
    await brush(12);
    q('[data-fragment="10-0"]').scrollIntoView({block:'center'});
    return {weights,fit:ratio(),components:all('[data-fragment]').length};
  }
  const n={w91:25,skater:107,redcap:77,schc:79}[task];
  await click('[data-review="'+task+'"]');
  await wait(()=>q('[data-assessment="'+task+'"]'),'trial '+task);
  await click('[data-regional-group="1"]');
  await brush(n);
  q('[data-regions]').scrollIntoView({block:'center'});
  return {fit:ratio(),selected:n};
}
async function visitConnectivityAssessment(h){
  await h.load('Ceara',184);
  await h.toolbar(selectMapAxes);
  await h.open('scmeans','Clusters');
  const result={passed:true};
  for(const task of ['manual','optimize','fragment','w91','skater','redcap','schc']){
    const item=await h.study(inspectConnectivityAssessment,task);
    if(item.selected||task==='fragment')item.keys=await h.selected(item.selected||12);
    if(['optimize','fragment','skater'].includes(task))await h.capture(task);
    result[task]=item;
  }
  await h.close();
  return result;
}
module.exports={visitConnectivityAssessment};
