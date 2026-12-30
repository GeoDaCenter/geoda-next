// Can run in either the desktop toolbar or Web application. All layer
// actions use the on-screen controls, with no programmatic store mutations.
async function driveLayerAssociation(step) {
  const q=s=>document.querySelector(s);
  async function wait(check){
    for(let i=0;i<600;i++){
      const alert=q('[role=alert]');
      if(alert?.innerText)throw Error(alert.innerText);
      if(check())return;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error(step+' waiting for '+check.toString());
  }
  async function click(selector){
    await wait(()=>q(selector)&&!q(selector).disabled);
    const el=q(selector);
    el.scrollIntoView({block:'center'});
    await new Promise(r=>requestAnimationFrame(r));
    const r=el.getBoundingClientRect();
    if(!el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)))
      throw Error('Covered '+selector+' '+JSON.stringify(r)+' '+document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)?.outerHTML?.slice(0,100));
    el.click();
  }
  const set=(selector,value)=>{
    const el=q(selector);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
  };
  if(step==='select-points'){
    const previous=q('tbody[data-epoch]').dataset.rev;
    await click('tbody tr[data-key="12243012"] th');
    await wait(()=>q('tbody[data-epoch]').dataset.rev!==previous);
    await wait(()=>q('tbody tr[data-key="12243012"]').ariaSelected==='true');
    q('tbody tr[data-key="12012068"]').dispatchEvent(new MouseEvent('click',{bubbles:true,shiftKey:true}));
    await wait(()=>q('tbody tr[data-key="12012068"]').ariaSelected==='true');
    return;
  }
  if(step==='assign'||step==='count') {
    const assign=step==='assign';
    await wait(()=>q('#tools-ready')?.dataset.ready==='true' &&
      q('#join-aggregate')?.value===(assign?'assign':'count'));
    if(q('#join-field').value!==(assign?'SA':'SC')) throw Error('Default field name mismatch');
    if(assign) set('#join-column','area_num_1');
    await click('#tools-preview');
    await wait(()=>q('#tools-apply:enabled'));
    const summary=q('#join-summary')?.innerText;
    if(assign && !summary?.includes('3 unmatched')) throw Error('Unexpected assignment '+summary);
    const total=Array.from(q('tbody[data-preview]').rows).reduce((v,row)=>v+Number(row.cells[1].textContent),0);
    if(!assign && total!==1409)throw Error('Unexpected spatial count '+total);
    await click('#tools-apply');
    await wait(()=>q('[data-column="'+(assign?'SA':'SC')+'"]'));
    return assign?summary:total;
  }
  await click('#layer-settings');
  await wait(()=>q('#layer-settings-dialog[open]'));
  const section=q(step==='style'?'#overlay-opacity':'#associate-field')?.closest('details');
  if(section&&!section.open){
    section.querySelector('summary').click();
    await wait(()=>section.open);
  }
  if(step==='link'){
    set('#associate-field','area_num_1');
    set('#associate-source','Commu_Area');
    if(!q('#associate-lines').checked)await click('#associate-lines');
    await click('#associate-set');
    await wait(()=>q('#layer-settings').innerText.includes('linked'));
    return;
  }
  if(step==='style'){
    set('#overlay-opacity','0');
    await click('#overlay-boundary');
    await click('#overlay-apply');
    return;
  }
  if(step==='clear'){
    await click('#associate-clear');
    await wait(()=>!q('#layer-settings').innerText.includes('linked'));
    return;
  }
  if(step==='transfer'){
    const summary=q('#associate-summary')?.innerText;
    await click('#associate-select');
    return summary;
  }
  throw Error('Unknown action '+step);
}
module.exports={driveLayerAssociation};
