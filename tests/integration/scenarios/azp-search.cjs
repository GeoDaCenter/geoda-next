const {selectMapAxes}=require('./thematic-maps.cjs');

// No presets. Exercise the same controls exposed to students, including
// a saved table field from the preceding SCHC exercise.
async function inspectAzpSearch(task){
  const q=s=>document.querySelector(s);
  const tick=()=>new Promise(resolve=>setTimeout(resolve,25));
  async function wait(test,label){
    for(let i=0;i<600;i++){
      const error=q('[data-study] [role=alert]')?.textContent;
      if(error)throw Error(task+' · '+error);
      if(test())return;
      await tick();
    }
    throw Error('AZP '+task+' '+label+' '+document.body.innerText.slice(-180));
  }
  async function set(s,value){
    await wait(()=>q(s)&&!q(s).disabled,s);
    const el=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
    await tick();
    await wait(()=>q(s)?.value===String(value),s+' '+value);
  }
  async function click(s){
    await wait(()=>q(s)&&!q(s).disabled,s);
    q(s).click();
    await tick();
  }
  if(task==='schc'){
    await set('[data-study="schc"] [data-region-field]','CLschc');
    await click('[data-study="schc"] button[type=submit]');
    await wait(()=>q('[data-region-ratio]')&&q('#hierarchy-field')?.value==='CLschc','SCHC result');
    const ratio=+q('[data-region-ratio]').textContent;
    q('#hierarchy-save').click();
    return ratio;
  }
  if(task==='saved'){
    await wait(()=>q('tbody[data-epoch]')?.closest('table').ariaBusy==='false'&&q('[data-column="CLschc"]'),'table column');
    return 'CLschc';
  }
  const input=name=>'[data-study="azp"] [data-setting="'+name+'"]';
  const choose=(name,value)=>set(input(name),value);
  const metric=name=>JSON.parse(q('[data-metric="'+name+'"]').title);
  const run=async name=>{
    await click('[data-study="azp"] button[type=submit]');
    await wait(()=>q('[data-search-method]')&&q('[data-metric=withinSS]'),name);
    const {source,searchMethod,searchSeed}=q('[data-search-method]').dataset;
    return {source,searchMethod,seed:+searchSeed,initialSS:metric('initialSS'),withinSS:metric('withinSS'),
      betweenRatio:metric('betweenRatio'),moved:+q('[data-reassigned]').dataset.reassigned};
  };
  async function examine(i){
    await set('input[aria-label="Search step"]',String(i));
    const step=q('[data-search-step]').dataset;
    const slot=+q('[data-search-slot]').dataset.searchSlot;
    const paint=()=>document.querySelectorAll('[data-regions] [data-selected="true"]').length;
    await click('[data-search-slot]');
    await wait(()=>paint()===1&&q('[data-regions] [data-slot="'+slot+'"]').dataset.selected==='true','moved cell');
    q('[data-search-method]').scrollIntoView({block:'center'});
    return {i,slot,wss:+step.searchWss,counter:+step.counter,aspiration:q('[data-search-step]').innerText.includes('Aspiration')};
  }
  if(task==='tabu'){
    await click('[data-seed-check]');
    if(!q(input('seed')).disabled)throw Error('Enable random seed');
    await click('[data-seed-check]');
    await choose('seed','123456789');
    await choose('search','tabu');
    const auto=q(input('iterations')).placeholder;
    if(q(input('iterations')).value!=='')throw Error('ConvTabu should default to automatic');
    await choose('k','8');
    const fewer=q(input('iterations')).placeholder;
    await choose('k','12');
    const tabu=await run('tabu');
    await choose('tabu','50');
    await choose('iterations','25');
    const tabu50=await run('tabu50');
    return {auto,fewer,tabu,tabu50,step:await examine(17)};
  }
  if(task==='cool'){
    await choose('search','sa');
    const sa=await run('sa');
    await choose('iterations','5');
    const sa5=await run('sa5');
    await choose('cooling','0.8');
    const anneal=await run('anneal');
    return {sa,sa5,anneal,step:await examine(4)};
  }
  if(task==='arisel'){
    await click('[data-arisel]');
    const arisel10=await run('arisel10');
    await choose('starts','50');
    const arisel50=await run('arisel50');
    await click('[data-search-method] summary');
    const seed=+q('[data-chosen-start]').textContent;
    const count=document.querySelectorAll('[data-candidate-start]').length;
    q('[data-chosen-start]').scrollIntoView({block:'center'});
    return {arisel10,arisel50,seed,count};
  }
  await choose('initialField','CLschc');
  if(q('[data-arisel]').checked||q('[data-schc-start]').checked)throw Error('Ambiguous start');
  const schc=await run('schc');
  await click('[data-reassigned]');
  await wait(()=>document.querySelectorAll('[data-regions] [data-selected="true"]').length===26,'changed rows');
  q('[data-search-method]').scrollIntoView({block:'center'});
  return {schc};
}
async function visitAzpSearch(h){
  await h.load('Ceara',184);
  await h.open('schc','Clusters');
  const ratio=await h.study(inspectAzpSearch,'schc');
  const field=await h.table(inspectAzpSearch,'saved');
  await h.closeAfterSave();
  await h.toolbar(selectMapAxes);
  await h.open('azp','Clusters');
  const cases={};
  for(const task of ['tabu','cool','arisel','initial']){
    const result=await h.study(inspectAzpSearch,task);
    if(task!=='arisel')result.keys=await h.selected(task==='initial'?26:1);
    await h.capture(task);
    cases[task]=result;
  }
  await h.close();
  return {passed:true,ratio,field,cases};
}
module.exports={visitAzpSearch};
