// Vol I §8.3. Exercise the same listbox sequence as VariableSettingsDlg.
async function configureChartVariables(kind,step) {
  const root=()=>document.querySelector('[data-study="'+kind+'"]');
  const q=s=>root()?.querySelector(s);
  const all=s=>Array.from(root()?.querySelectorAll(s)??[]);
  const tick=()=>new Promise(r=>setTimeout(r,24));
  async function wait(test) {
    for(let i=0;i<620;i++){
      if(q('[role=alert]')?.innerText)throw Error(q('[role=alert]').innerText);
      if(test())return;
      await tick();
    }
    throw Error('Variables '+kind+' '+step+' '+test+' '+root()?.innerText.slice(-280));
  }
  const click=async s=>{await wait(()=>q(s+':enabled'));q(s).click();await tick()};
  async function set(s,v) {
    await wait(()=>q(s+':enabled'));
    const el=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
    await tick();
    if(q(s)?.value!==v)throw Error('Failed to select '+s+' '+v);
  }
  const bubble=kind==='bubble';
  const controls=()=>all('[data-variable]');
  const read=()=>controls().map(el=>el.value);
  const canvas=()=>q('canvas[data-layer=fallback]');
  const stats=()=>JSON.parse(root()?.dataset.numbers||'{}');
  const fields=['peduc_20','pserv_20','pepov_20'];
  const expected=bubble?[...fields,'pepov_20']:fields;
  if(step==='open'){
    await wait(()=>q('[data-variables40][open]'));
    for(const [i,v] of fields.entries())await set('[data-variable="'+i+'"]',v);
    if(read().join()!==expected.join())throw Error('Selected variables '+read());
    const labels=controls().map(el=>el.getAttribute('aria-label'));
    await click('[data-variable-sort]');
    if(read().join()!==expected.join())throw Error('Sorting changed variables');
    await set('[data-variable="2"]','pfood_20');
    const copied=read().at(-1);
    if(copied!=='pfood_20')throw Error('Bubble size did not set color');
    if(bubble){
      await set('[data-variable="3"]','Region');
      if(read().slice(2).join()!=='pfood_20,Region')throw Error('Independent color unavailable');
    }
    await set('[data-variable="2"]','pepov_20');
    if(read().join()!==expected.join())throw Error('Wrong variable order');
    return {title:q('[data-variables40]').getAttribute('aria-label'),labels,copied,initial:read(),
      n:+q('[data-usable]').dataset.usable};
  }
  if(step==='draw'){
    if(bubble)await click('[data-variable-ok]');
    else controls()[2].dispatchEvent(new MouseEvent('dblclick',{bubbles:true,cancelable:true}));
    await wait(()=>!q('[data-variables40]')&&stats().n===570&&canvas()?.dataset.visible==='570'&&canvas().dataset.renderer!=='pending');
    if(stats().fields.join()!==fields.join()||canvas().dataset.renderer!=='webgpu')
      throw Error('Incomplete WebGPU plot '+JSON.stringify(canvas().dataset));
    if(bubble){
      await click('[data-multi-options]');
      await click('[data-adjust-bubble]');
      await set('[data-bubble-scale]','0.5');
      await click('dialog button[type=submit]');
      await wait(()=>stats().scale===.5);
      const buttons=all('[data-multi-class]');
      const legend=buttons[0]?.closest('.m20-legend');
      if(!legend||legend.scrollWidth>legend.clientWidth+1||buttons.some(b=>b.scrollWidth>b.clientWidth+1))
        throw Error('Clipped classification legend');
      const counts=buttons.map(el=>+el.dataset.count);
      if(counts.join()!=='0,90,225,152,82,21')throw Error('Color classes '+counts);
      await click('[data-multi-class="5"]');
      await wait(()=>canvas()?.dataset.selected==='21');
      return {...stats(),counts};
    }
    await wait(()=>canvas()?.dataset.selected==='21');
    await click('[data-empty-space]');
    await wait(()=>stats().pairs?.length===3&&all('[data-nearest]').length===3);
    const ids=all('[data-nearest]').map(el=>el.title.split(' ↔ '));
    await click('[data-nearest="3"]');
    await wait(()=>canvas()?.dataset.selected==='2');
    return {...stats(),ids};
  }
  if(step==='cancel'){
    await click('[data-plot-variables]');
    await set('[data-variable="0"]','pfood_20');
    if(bubble)await click('[data-variable-cancel]');
    else q('[data-variables40]').dispatchEvent(new Event('cancel',{cancelable:true}));
    await wait(()=>!q('[data-variables40]'));
    const labels=all('select[data-field]').map(el=>el.value);
    if(labels.join()!==expected.join()||stats().fields.join()!==fields.join())throw Error('Cancel did not restore fields');
    return labels;
  }
  throw Error('Unknown action '+step);
}

async function visitChartVariablesDialog(h){
  await h.load('Oaxaca',570);
  const result={passed:true};
  for(const [kind,record,n] of [['bubble','bubble',21],['3d','cube',2]]){
    await h.open(kind,'Explore');
    const ui=step=>h.study(configureChartVariables,kind,step);
    const dialog=await ui('open');
    await h.capture(record+'-variables');
    const plot=await ui('draw');
    const keys=await h.selected(n);
    const restored=await ui('cancel');
    if((await h.selected(n)).join()!==keys.join())throw Error('Cancel changed linked IDs');
    result[record]={dialog,plot,keys,restored};
    await h.close();
  }
  return result;
}
module.exports={visitChartVariablesDialog};
