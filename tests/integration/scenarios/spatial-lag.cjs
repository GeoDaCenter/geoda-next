// Actual Weights Manager creation, right-click Table > Calculator and
// per-neighbor decomposition. CPU and GPU linking is checked by the host.
async function configureLagWeights(){
  const q=s=>document.querySelector('[data-study=weights22] '+s);
  const tick=()=>new Promise(r=>setTimeout(r,20));
  async function wait(test){
    for(let i=0;i<600;i++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').innerText);
      if(test())return;
      await tick();
    }
    throw Error('Weight creation '+test+' '+q('.wm22')?.innerText.slice(-200));
  }
  async function click(s){await wait(()=>q(s)?.matches(':enabled'));q(s).click();await tick();}
  async function set(s,v){
    await wait(()=>q(s)?.matches(':enabled'));
    const el=q(s);
    if(el.value===v)return;
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);
    el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
    await tick();
    if(q(s)?.value!==v)throw Error('Failed setting '+s+' to '+v);
  }
  const result={};
  for(const name of ['d73','k6','d73k6','idm','idk','idk2','epa']){
    if(!q('#weights22-id'))await click('#weights22-new');
    await set('#weights22-id','idd');
    const advanced=['idm','idk','idk2','epa'].includes(name);
    await click(advanced?'#weights22-advanced':'#weights22-distance');
    if(name==='d73k6'){
      await set('#distance22-method','intersection');
      await set('[aria-label="First weights"]','d73');
      await set('[aria-label="Second weights"]','k6');
    }else if(name==='epa'){
      await set('#advanced22-family','kernel');
      await click('#advanced22-km');
      await set('#advanced22-diagonal','apply');
      await set('#advanced22-bandwidth','adaptive');
      await set('[aria-label="Number of neighbors"]','7');
    }else{
      if(advanced){
        await click(name==='idm'?'#advanced22-metres':'#advanced22-km');
        if(name==='idk2')await set('#advanced22-power','2');
      }else{
        await set('#distance22-source','xy');
        await set('[aria-label="Distance X"]','XKM');await set('[aria-label="Distance Y"]','YKM');
      }
      if(name==='d73')await set('#distance22-threshold','73');
      else{
        await set('#distance22-method','knn');
        await set('[aria-label="Number of neighbors"]','6');
      }
    }
    await set('#weights22-name',name);
    await click('#weights22-create');
    if(name==='d73')await click('#threshold120-yes');
    await wait(()=>q('#weights22-active:enabled')?.value===name&&q('.wm22')?.dataset.weights===name&&
      q('[data-property=Links]')&&!q('#weights22-create'));
    result[name]=+q('[data-property=Links]').textContent.replaceAll(',','');
  }
  return result;
}

async function readLagTable(step,opt={}){
  const q=s=>document.querySelector(s);
  const tick=()=>new Promise(r=>setTimeout(r,20));
  async function wait(test){
    for(let i=0;i<700;i++){
      if(q('.tool-error'))throw Error(q('.tool-error').innerText);
      if(test())return;
      await tick();
    }
    throw Error(step+' '+test+' '+q('#tools-ready')?.innerText.slice(0,390));
  }
  async function click(s){
    await wait(()=>q(s)&&!q(s).disabled);
    q(s).scrollIntoView({block:'nearest'});q(s).click();await tick();
  }
  async function set(s,v){
    await wait(()=>q(s)?.matches(':enabled'));
    const el=q(s);
    if(el.value===v)return;
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);
    el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));await tick();
    if(q(s)?.value!==v)throw Error('Set '+s+' = '+v+' failed');
  }
  async function search(id){
    await set('#lag69-id',id);await click('#lag69-find');
    await wait(()=>q('#lag69-summary')?.dataset.id===id);
  }
  function values(){
    const el=q('#lag69-summary');
    const num=v=>v===''?null:+v;
    const terms=Array.from(document.querySelectorAll('[data-term69]'),row=>{
      const d=row.dataset;
      return [d.term69,num(d.value),num(d.weight),num(d.effective),num(d.product)];
    });
    return {result:num(el.dataset.result),normalizer:num(el.dataset.normalizer),terms};
  }
  if(step==='start'){
    await wait(()=>q('tbody[data-epoch] td[data-cell-index]'));
    q('tbody[data-epoch] td[data-cell-index]').dispatchEvent(new MouseEvent('contextmenu',
      {bubbles:true,cancelable:true,clientX:50,clientY:70}));
    await click('#selection-menu-calculate');
    await wait(()=>q('#tools-ready[data-ready=true][data-tool=calculate]'));
    await click('#calc-lag');
    await wait(()=>q('#calc-weights')?.value==='epa'&&q('#calc-standard'));
    await set('#calc-x','SERV_16');
    return q('#calc-weights').value;
  }
  if(step==='run'){
    await set('#calc-weights',opt.name);
    await wait(()=>q('#calc-standard'));
    await set('#calc-field',opt.field);
    // Choose each lag explicitly. Changing the matrix can reset the switches.
    if(opt.name!=='epa'){
      for(const [prop,enabled] of [['median',opt.key==='median'],
          ['diagonal',['window','windowSum','inverseWindow'].includes(opt.key)],
          ['standard',['mean','window','standard','inverseWindow'].includes(opt.key)]]){
        if(q('#calc-'+prop).checked!==enabled)await click('#calc-'+prop);
      }
    }
    if(!q('#lag69-formula')?.textContent.startsWith(opt.field+' = '))throw Error('Expression');
    if(opt.name==='epa'&&(!q('#calc-standard').disabled||!q('#calc-diagonal').disabled||!q('#calc-median').disabled||
        !q('#calc-diagonal').checked))throw Error('Kernel locks');
    if(q('#calc-median').checked&&(q('#calc-standard').checked||q('#calc-diagonal').checked))throw Error('Median options');
    await click('#tools-preview');await wait(()=>q('#tools-apply:enabled'));
    await click('#lag69-detail');
    await wait(()=>q('#lag69-summary')?.dataset.id==='1');
    q('.lag69').scrollIntoView({block:'start'});
    const r=values();
    if(Math.abs(r.result-Number(q('[data-preview] tr td').textContent))>1e-12)throw Error('Preview mismatch');
    return r;
  }
  if(step==='missing'){
    await set('#lag69-id','not-an-id');await click('#lag69-find');
    await wait(()=>q('.lag69 [role=alert]')?.textContent.includes('ID not found'));
    if(q('#lag69-summary'))throw Error('Stale result');
    const isolated=[];
    for(const id of ['269','287']){
      await search(id);
      if(!q('#lag69-neighbors').disabled||!q('#lag69-summary').textContent.includes('No neighbors'))
        throw Error('Isolate '+id);
      isolated.push(values().result);
    }
    await search('1');return isolated;
  }
  if(step==='linked'){
    await click('[data-term69="95"] button');
    await wait(()=>q('[data-term69="95"] button[aria-pressed=true]'));
    await click('#lag69-current');await wait(()=>q('#lag69-summary')?.dataset.id==='95');
    return values().result;
  }
  if(step==='neighbors'){
    await search('1');await click('#lag69-neighbors');
    await wait(()=>document.querySelectorAll('[data-term69] button[aria-pressed=true]').length===opt.count);
    return true;
  }
  if(step==='save'){
    await click('#lag69-focal');
    await wait(()=>q('[data-preview] tr[aria-selected=true]'));
    await click('#tools-apply');
    const column=()=>q('button[data-column="'+opt.field+'"]')?.closest('th').dataset.fieldIndex;
    const cell=()=>q('tbody[data-epoch] tr[data-key="1"] td[data-cell-index="'+column()+'"]');
    await wait(()=>!q('#tools-ready')&&cell());
    cell().scrollIntoView({block:'nearest',inline:'center'});
    return +cell().title;
  }
  throw Error(step);
}
async function visitSpatialLag(h){
  await h.load('ItalyBanks',261);
  await h.open('weights22','Tools');
  const links=await h.study(configureLagWeights);
  await h.close();
  const active=await h.table(readLagTable,'start');
  const cases={},result={passed:true,links,active,cases};
  for(const [key,name,field] of [
    ['mean','d73k6','W1_SERV16'],['sum','d73k6','W2_SERV16'],
    ['median','d73k6','W3_SERV16'],['windowSum','d73k6','W5_SERV16'],
    ['window','d73k6','W4_SERV16'],['meters','idm','ID_SERV16'],
    ['squared','idk2','ID2_SERV16'],['scaled','idk','IDK_SERV16'],['standard','idk','IDR_SERV16'],
    ['inverseWindow','idk','IDW_SERV16'],['kernel','epa','EPA_SERV16']]){
    cases[key]=await h.table(readLagTable,'run',{key,name,field});
    if(key==='mean'){
      result.isolates=await h.table(readLagTable,'missing');
      result.selectedLag=await h.table(readLagTable,'linked');
      result.neighbor=await h.selected(1);
      await h.table(readLagTable,'neighbors',{count:6});
      result.linked=await h.selected(6);
      await h.capture('meanlag');
    }
    if(key==='scaled')await h.capture('potential');
    if(key==='inverseWindow')await h.capture('lagwindow');
    if(key==='kernel'){
      await h.table(readLagTable,'neighbors',{count:7});
      result.support=await h.selected(7);
      await h.capture('lagkernel');
      result.saved=await h.table(readLagTable,'save',{field});
      result.after=await h.selected(1);
    }
  }
  return result;
}
module.exports={visitSpatialLag};
