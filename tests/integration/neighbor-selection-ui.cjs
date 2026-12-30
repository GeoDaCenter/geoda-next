// Each function executes inside the corresponding desktop renderer, or the
// single Web workspace. Do not rely on Node globals or synthetic model state.
async function inspectIsolates(action){
  const q=s=>document.querySelector('[data-study=weights22] '+s);
  const count=()=>+document.querySelector('[data-study=weights22]')?.dataset.count;
  const tick=()=>new Promise(resolve=>setTimeout(resolve,20));
  async function wait(fn){
    for(let t=0;t<550;t++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').innerText);
      if(fn())return;
      await tick();
    }
    throw Error(action+' '+fn+' '+q('.wm22')?.innerText.slice(-250));
  }
  if(action==='connected'){
    q('#weights32-connected').click();
    await wait(()=>count()===259);
    return count();
  }
  const name=action==='isolates'?'italy_d73':'id_km';
  await wait(()=>q('#weights22-active:enabled'));
  const picker=q('#weights22-active');
  picker.value=name;
  picker.dispatchEvent(new Event('change',{bubbles:true}));
  await wait(()=>q('.wm22')?.dataset.weights===name&&q('#weights22-active:enabled'));
  if(action==='isolates'){
    if(q('[data-property="Non-zero"]').textContent!=='7.87%'||
       q('[data-property="Min / Max"]').textContent!=='0 / 59')throw Error('Band properties');
    await wait(()=>q('[data-isolates="2"]')?.innerText.includes('269, 287'));
    q('#weights22-graph').click();
    await wait(()=>q('.wm22 circle'));
    q('#weights32-isolates').click();
    await wait(()=>count()===2);
  }
  return count();
}
async function configureThematicMap(action,weights,n){
  const q=s=>document.querySelector(s);
  const tick=()=>new Promise(resolve=>setTimeout(resolve,20));
  async function wait(fn){
    for(let t=0;t<550;t++){if(fn())return;await tick();}
    throw Error('Neighbor overlay '+action+' '+fn+' '+q('#neighbors32-toggle')?.outerHTML);
  }
  const button=()=>q('#neighbors32-toggle');
  await wait(()=>button()?.dataset.weights===weights);
  async function toggle(){
    const map=q('.map-window .plot.map');
    if(!map){button().click();return;}
    map.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,button:2}));
    await wait(()=>q('#brush-neighbors:enabled'));
    const entry=q('#brush-neighbors');
    entry.closest('details').querySelector('summary').click();
    if(entry.getAttribute('aria-checked')!==button().getAttribute('aria-pressed'))throw Error('Popup checkbox');
    entry.click();
  }
  if(action==='show'||action==='hide')await toggle();
  if(action==='hide'){
    await wait(()=>button().getAttribute('aria-pressed')==='false');
    return true;
  }
  await wait(()=>button().getAttribute('aria-pressed')==='true'&&+button().dataset.count===n);
  if(action==='style'){
    button().dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,button:2}));
    await wait(()=>q('#neighbors32-colors[open]'));
    for(const [what,value] of [['fill','#5f57dc'],['outline','#24204f']]){
      const el=q('#neighbors32-'+what);
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,value);
      el.dispatchEvent(new Event('input',{bubbles:true}));
      await tick();
    }
    q('#neighbors32-apply').click();
    await wait(()=>button().querySelector('g').getAttribute('fill')==='#5f57dc');
  }
  return +button().dataset.count;
}
async function calculateNeighborRates(part){
  const q=s=>document.querySelector(s);
  const tick=()=>new Promise(r=>setTimeout(r,20));
  async function wait(test){
    for(let t=0;t<700;t++){
      if(q('.tool-error'))throw Error(q('.tool-error').innerText);
      if(test())return;
      await tick();
    }
    throw Error(part+' '+test+' '+q('#tools-ready')?.innerText.slice(-150));
  }
  async function click(s){
    await wait(()=>q(s)&&!q(s).disabled);
    q(s).click();await tick();
  }
  async function set(s,value){
    await wait(()=>q(s)?.matches(':enabled'));
    const el=q(s);
    if(el.value===value)return;
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
    await tick();
    if(q(s).value!==value)throw Error('Failed to set '+s+' to '+value);
  }
  const report={};
  async function preview(key,target){
    await click('#tools-preview');
    await wait(()=>q('#tools-apply:enabled')&&q('tbody[data-preview]')?.rows.length===100);
    const value=Number(q('tbody[data-preview] tr td').textContent);
    if(Math.abs(value-target)>2e-9||!Number.isFinite(value))throw Error(key+' '+value+' != '+target);
    report[key]=+value.toFixed(9);
  }
  if(part==='close'){await click('#tools-close');return true;}
  await click('#calculator-toggle');
  await wait(()=>q('#tools-ready[data-ready=true][data-tool=calculate]'));
  if(part==='rates'){
    await click('#calc-rates');
    await set('#calc-x','DIS20');
    await set('#calc-y','PTOT20');
    if(q('#calc-x').value!=='DIS20'||q('#calc-y').value!=='PTOT20')throw Error('Disability rate variables');
    await set('#calc-operation','spatialrate');
    for(const [name,expected] of [['oaxaca_q',.103271126],['oaxaca_k6',.113559322],['oaxaca_idk6',.113559322]]){
      await set('[data-rate-weights]',name);
      await preview(name,expected);
    }
    await set('#calc-operation','spatialeb');
    await set('[data-rate-weights]','oaxaca_region');
    await preview('block',.053500614);
  }else if(part==='ratio'){
    await click('#calc-bivariate');
    await set('#calc-operation','divide');
    await set('#calc-x','ID_EVENT');
    await set('#calc-y','ID_BASE');
    await set('#calc-field','ID_RATE');
    await preview(part,.120080829);
  }else{
    await click('#calc-lag');
    const name=part==='window'?'id_km':'oaxaca_idk6';
    await wait(()=>Array.from(q('#calc-weights')?.options||[]).some(o=>o.value===name));
    await set('#calc-weights',name);
    await wait(()=>q('#calc-standard'));
    if(q('#calc-standard').checked||q('#calc-diagonal').checked)throw Error('Inverse distance defaults');
    if(part==='window'){
      await set('#calc-x','SERV_16');
      await set('#calc-field','IDS_SERV16');
      await click('#calc-diagonal');
      await preview('sum',.733908521);
      await click('#calc-standard');
      await preview('window',1.204542535);
    }else{
      await set('#calc-x',part==='ID_EVENT'?'DIS20':'PTOT20');
      await set('#calc-field',part);
      await preview(part,part==='ID_EVENT'?62.257720281:518.465111341);
      await click('#tools-apply');
      await wait(()=>!q('#tools-ready')&&q('#calculator-toggle'));
      return report;
    }
  }
  await click('tbody[data-preview] tr');
  await wait(()=>q('tbody[data-preview] tr[aria-selected=true]'));
  return report;
}

async function visitNeighborSelection(h){
  const r={};
  await h.load('Weights32Italy',261,'gdan');
  await h.open('weights22','Tools');
  await h.study(inspectIsolates,'isolates');
  r.isolates=await h.selected(2);
  r.none=await h.toolbar(configureThematicMap,'show','italy_d73',0);
  await h.capture('isolates32');
  await h.study(inspectIsolates,'inverse');
  r.knn=await h.toolbar(configureThematicMap,'style','id_km',12);
  if(r.isolates.join()!==(await h.selected(2)).join())throw Error('Overlay changed selection');
  await h.capture('neighbors32','toolbar');
  await h.study(inspectIsolates,'isolates');
  await h.toolbar(configureThematicMap,'same','italy_d73',0);
  await h.study(inspectIsolates,'connected');
  r.connected=(await h.selected(259)).length;
  await h.toolbar(configureThematicMap,'hide','italy_d73');
  await h.close();
  r.window=await h.table(calculateNeighborRates,'window');
  await h.selected(1);
  await h.capture('inverse32');
  await h.table(calculateNeighborRates,'close');
  await h.load('Weights32Oaxaca',570,'gdan');
  r.rates=await h.table(calculateNeighborRates,'rates');
  r.municipality=await h.selected(1);
  r.queen=await h.toolbar(configureThematicMap,'show','oaxaca_q',6);
  await h.capture('rateCalc32');
  await h.table(calculateNeighborRates,'close');
  for(const id of ['ID_EVENT','ID_BASE','ratio'])Object.assign(r,await h.table(calculateNeighborRates,id));
  if(r.municipality.join()!==(await h.selected(1)).join())throw Error('Changed focus');
  await h.capture('weightedRate32');
  await h.table(calculateNeighborRates,'close');
  await h.toolbar(configureThematicMap,'hide','oaxaca_q');
  return {passed:true,...r};
}
module.exports={visitNeighborSelection};
