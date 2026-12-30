const {driveMapExport}=require('../map-export-ui.cjs');
async function inspectPalettes(action){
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
async function visitMapPalettes(h){
  await h.load('Ceara',184);
  await (h.overview||h.toolbar)(async()=>{
    if(!window.geo)window.dispatchEvent(new CustomEvent('geoda-map-options',{detail:'overviewVariables'}));
    const wait=async f=>{
      for(let i=0;i<240;i++){
        if(f())return;
        await new Promise(r=>setTimeout(r,25));
      }
      throw Error('Overview variables '+f);
    };
    const dialog=()=>document.querySelector('dialog[aria-label="Overview variables"][open]');
    await wait(dialog);
    for(const [id,field] of [['x','housing'],['y','sanitation']]){
      const el=dialog().querySelector('#theme-'+id);
      if(el.value===field)continue;
      el.value=field;
      el.dispatchEvent(new Event('change',{bubbles:true}));
      await wait(()=>el.value===field);
    }
    dialog().querySelector('p button').click();
    return true;
  });
  await h.openStyles?.();
  const style=h.styles||h.toolbar;
  const report={passed:true,initial:await style(driveMapExport,'legend')};
  report.high=await h.selected(6);
  for(const action of ['sequential','diverging','cancel','thematic']){
    const view=report[action]=await style(inspectPalettes,action);
    view.keys=await h.selected(action==='thematic'?9:6);
    if(action==='sequential'||action==='thematic')await h.capture(action,h.styles?'styles':'toolbar');
  }
  return report;
}
module.exports={visitMapPalettes};
