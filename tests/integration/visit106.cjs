const {driveMap33}=require('./map33-ui.cjs');
async function schemes106(action){
  const q=s=>document.querySelector(s);
  const items=()=>Array.from(document.querySelectorAll('.gda-legend[data-map-field=housing] [data-legend-item]'));
  async function wait(test){
    for(let i=0;i<500;i++){
      if(test())return;
      await new Promise(done=>setTimeout(done,22));
    }
    throw Error(action+' '+q('[role=alert]')?.textContent);
  }
  async function click(sel){
    await wait(()=>q(sel+':enabled'));
    q(sel).click();
    await new Promise(done=>setTimeout(done,22));
  }
  const colors=()=>items().map(el=>el.dataset.color);
  const before=colors();
  items()[3].dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
  await wait(()=>q('#legend-options[open]'));
  const selector='[data-ramp="'+(action==='cancel'?'sequential':action)+'"]';
  await click('#legend-palette');
  await wait(()=>q('#palette-menu:popover-open'));
  const ramp=Array.from(q(selector).querySelectorAll('[data-sample]'),el=>el.dataset.sample);
  await click(selector);
  if(q('#legend-palette').dataset.preset!==q(selector).dataset.ramp||q('#palette-menu:popover-open'))throw Error('Inactive ramp');
  if(action==='thematic')await click('#legend-reverse');
  if(action==='cancel'){
    q('#legend-options').dispatchEvent(new Event('cancel',{cancelable:true}));
  }else await click('#legend-apply');
  const expected=action==='cancel'?before:action==='thematic'?ramp.slice().reverse():ramp;
  await wait(()=>!q('#legend-options')&&colors().join()===expected.join());
  const selected=items().map(el=>+el.dataset.selected);
  if(action==='thematic'){
    items()[0].click();
    await wait(()=>items()[0]?.dataset.selected==='9');
  }
  return {ramp,colors:colors(),selected,counts:items().map(el=>+el.dataset.count),
    cuts:JSON.parse(q('.gda-legend[data-map-field=housing]').dataset.breaks)};
}
async function visit106(h){
  await h.load('Ceara',184);
  const report={passed:true,initial:await h.toolbar(driveMap33,'legend')};
  report.high=await h.selected(6);
  for(const action of ['sequential','diverging','cancel','thematic']){
    const view=report[action]=await h.toolbar(schemes106,action);
    view.keys=await h.selected(action==='thematic'?9:6);
    if(action==='sequential'||action==='thematic')await h.capture(action,'toolbar');
  }
  return report;
}
module.exports={visit106};
