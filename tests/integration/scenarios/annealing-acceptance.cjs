const {selectMapAxes}=require('./thematic-maps.cjs');

// No presets. Exercise the same controls exposed to students, including
// a saved table field from the preceding SCHC exercise.
async function inspectAnnealing(task){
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
  if(task==='makeSchc'){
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
  if(task==='sa'){
    await choose('search','sa');
    await choose('seed','123456789');
    await click('[data-serial-order]');
  }else if(task==='sa5')await choose('iterations','5');
  else if(task==='anneal')await choose('cooling','0.8');
  else if(task==='arisel10')await click('[data-arisel]');
  else if(task==='arisel50')await choose('starts','50');
  else await choose('initialField','CLschc');
  const record=await run(task);
  await wait(()=>q('[data-serial-sa]'),'acceptance plot');
  const buttons=Array.from(document.querySelectorAll('[data-temperature-step]'));
  record.bars=buttons.map(({dataset:d})=>[+d.direct,+d.draws,+d.accepted]);
  await click('[data-temperature-step="4"]');
  await wait(()=>q('[data-search-step="4"]'),'temperature 4');
  const d=q('[data-serial-sa]').dataset;
  record.counts=[+d.direct,+d.tests,+d.accepted];
  record.slot=+q('[data-search-slot]').dataset.searchSlot;
  record.wss=+q('[data-search-step]').dataset.searchWss;
  await click('[data-search-slot]');
  const paint=()=>document.querySelectorAll('[data-regions] [data-selected="true"]').length;
  await wait(()=>paint()===1&&q('[data-regions] [data-slot="'+record.slot+'"]').dataset.selected==='true','proposal on map');
  if(task==='schc'){
    await click('[data-reassigned]');
    await wait(()=>paint()===23,'changed tracts');
  }
  q('[data-serial-sa]').scrollIntoView({block:'center'});
  return record;
}
async function visitAnnealingAcceptance(h){
  await h.load('Ceara',184);
  await h.open('schc','Clusters');
  const ratio=await h.study(inspectAnnealing,'makeSchc');
  const field=await h.table(inspectAnnealing,'saved');
  await h.closeAfterSave();
  await h.toolbar(selectMapAxes);
  await h.open('azp','Clusters');
  const cases={};
  for(const task of ['sa','sa5','anneal','arisel10','arisel50','schc']){
    const item=await h.study(inspectAnnealing,task);
    item.keys=await h.selected(task==='schc'?23:1);
    if(['sa','arisel50','schc'].includes(task))await h.capture(task);
    cases[task]=item;
  }
  await h.close();
  return {passed:true,ratio,field,cases};
}
module.exports={visitAnnealingAcceptance};
