const {exerciseTimeEditor}=require('./time-groups.cjs');

// Remain serializable for desktop Table's isolated renderer.
async function exerciseTableRates(){
  const q=s=>document.querySelector(s);
  const tick=()=>new Promise(resolve=>setTimeout(resolve,25));
  async function wait(check,label){
    for(let t=0;t<680;t++){
      if(q('.tool-error'))throw Error(q('.tool-error').textContent);
      if(check())return;
      await tick();
    }
    throw Error('All Times '+label+' '+(q('#tools-ready')?.innerText||'').slice(-220));
  }
  async function set(selector,value){
    await wait(()=>q(selector)?.matches(':enabled'),selector);
    const el=q(selector);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
    await tick();
    if(q(selector).value!==value)throw Error('Unable to set '+selector+' to '+value);
  }
  async function click(selector){
    await wait(()=>q(selector)&&!q(selector).disabled,selector);
    q(selector).click();await tick();
  }
  async function preview(expected){
    await click('#tools-preview');
    await wait(()=>q('[data-preview] tr')&&q('#tools-apply:enabled'),'preview');
    const row=q('[data-preview]').rows[0];
    if(row.dataset.key!=='20001')throw Error('Unexpected first source key '+row.dataset.key);
    const values=Array.from(row.cells).slice(1).map(c=>+c.textContent);
    if(values.length!==expected.length||values.some((v,i)=>!(Math.abs(v-expected[i])<1e-10)))
      throw Error('Wrong values '+values+' vs '+expected);
    return values;
  }
  await click('#calculator-toggle');
  await wait(()=>q('#tools-ready[data-ready=true][data-tool=calculate]'),'editor');
  await click('#calc-bivariate');
  await set('#calc-operation','divide');
  await set('#calc-field','SHARE');
  await set('#calc-x','PHA00');
  await set('#calc-y','PTOT00');
  await set('#calc-time-x','all');
  const fixed=await preview([17/1540,29/1540,793/1540]);
  await set('#calc-time-y','all');
  const fraction=await preview([17/1540,29/1084,793/841]);
  await click('#calc-rates');
  await set('#calc-field','HEALTH');
  await set('#calc-x','PHA00');
  await set('#calc-y','PTOT00');
  await set('#calc-scale','100');
  await set('#calc-time-x','PHA10');
  await set('#calc-time-y','PTOT10');
  const specific=await preview([2900/1084]);
  await set('#calc-time-x','all');
  await set('#calc-time-y','all');
  const values=await preview(fraction.map(v=>v*100));
  const headers=Array.from(q('[data-preview]').closest('table').tHead.rows[0].cells,c=>c.textContent);
  if(headers.slice(1).join()!=='HEALTH_2000,HEALTH_2010,HEALTH_2020')throw Error('Missing fields '+headers);
  await click('[data-preview] tr');
  await wait(()=>q('[data-preview] tr[aria-selected=true]'),'linked selection');
  return {fixed,fraction,specific,values,headers};
}
async function applyTableRates(){
  const button=document.querySelector('#tools-apply:enabled');
  if(!button)throw Error('Grouped preview invalidated');
  button.click();
  for(let i=0;i<650;i++){
    const alert=document.querySelector('.tool-error');
    if(alert)throw Error(alert.textContent);
    if(!document.querySelector('#tools-ready'))return true;
    await new Promise(r=>setTimeout(r,25));
  }
  throw Error('Grouped result did not finish saving.');
}
async function verifyTableRates(){
  for(let i=0;i<260;i++){
    const groups=document.querySelector('[aria-label="Grouped Variables"]');
    if(groups){
      const names=Array.from(groups.options,o=>o.value);
      if(names.join()!=='PHA,PTOT,HEALTH')throw Error('Wrong groups after commit '+names);
      return names;
    }
    await new Promise(r=>setTimeout(r,25));
  }
  throw Error('Time editor did not open');
}
async function visitTableRates(h){
  await h.load('Oaxaca',570);
  await h.open('timeEditor','Time');
  await h.study(exerciseTimeEditor,['PHA','PTOT']);
  await h.close();
  const results=await h.table(exerciseTableRates);
  const selected=await h.selected(1);
  await h.capture('table32');
  await h.table(applyTableRates);
  const saved=await h.selected(1);
  if(selected.join()!==saved.join())throw Error('Selection changed after commit');
  await h.open('timeEditor','Time');
  const groups=await h.study(verifyTableRates);
  await h.close();
  return {passed:true,...results,keys:saved,groups};
}
module.exports={visitTableRates};
