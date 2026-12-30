const {exerciseTimeEditor}=require('../time-groups.cjs');
const {exerciseMultivariateMoran}=require('../multivariate-moran-ui.cjs');
const {readCalculatedFields}=require('./field-calculator.cjs');

async function inspectSerialCorrelation(step,n) {
  const root=()=>document.querySelector('[data-study="moranBi"]');
  const q=s=>root()?.querySelector(s);
  const all=s=>Array.from(root()?.querySelectorAll(s)||[]);
  const pause=()=>new Promise(r=>setTimeout(r,20));
  async function wait(test){
    for(let i=0;i<600;i++){
      if(test())return;
      await pause();
    }
    throw Error(step+' '+test+' '+root()?.innerText.slice(-250));
  }
  async function click(selector){
    await wait(()=>q(selector)?.matches(':enabled'));
    q(selector).scrollIntoView({block:'nearest'});
    q(selector).click();
    await pause();
  }
  if(step==='save'){
    await click('#serial100-open');
    const names=['Z2020','Z2010','W2020','W2010'];
    async function field(i,text){
      const el=q('[data-save100="'+i+'"]');
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,text);
      el.dispatchEvent(new Event('input',{bubbles:true}));
      await pause();
    }
    await field(0,'p_PHA20');
    const existing=q('#serial100-apply').disabled;
    await field(0,'w_second');
    const duplicate=q('#serial100-apply').disabled;
    for(const [i,name] of names.entries())await field(i,name);
    await wait(()=>q('#serial100-apply:enabled'));
    return {existing,duplicate,names:all('[data-save100]').map(el=>el.value)};
  }
  if(step==='commit'){
    q('#serial100-apply').click();
    return true;
  }
  const reverse=step==='moran';
  await click(reverse?'#serial100-swap':'[data-serial="'+step+'"] button');
  await wait(()=>reverse?q('#serial100-swap[aria-pressed=true]'):q('[data-serial="'+step+'"][aria-current=true]'));
  const {x,y,slope}=q('#serial100-axes').dataset;
  await click('#serial100-high');
  await wait(()=>+root().dataset.count===n);
  return {x,y,slope:+slope,n:+q('#serial100-high').innerText.split('·')[1],
    p:reverse?+q('[data-permutation100]').dataset.permutation100:null};
}

async function inspectSpaceTimeRegression(y,x,link){
  const root=()=>document.querySelector('[data-study="regression"]');
  const q=s=>root()?.querySelector(s);
  const all=s=>Array.from(root()?.querySelectorAll(s)||[]);
  const pause=()=>new Promise(r=>setTimeout(r,20));
  async function wait(test){
    for(let i=0;i<720;i++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').innerText);
      if(test())return;
      await pause();
    }
    throw Error('OLS '+test+' '+root()?.innerText.slice(-250));
  }
  async function set(s,values){
    await wait(()=>q(s)?.matches(':enabled'));
    const el=q(s);
    for(const option of el.options)option.selected=values.includes(option.value);
    el.dispatchEvent(new Event('change',{bubbles:true}));await pause();
    if(Array.from(el.selectedOptions).length!==values.length)throw Error('OLS inputs '+s);
  }
  await wait(()=>q('[data-reg-advanced]')||q('#model-method'));
  q('[data-reg-advanced]')?.click();
  await set('#model-method',['ols']);
  await set('#model-weights',['none']);
  await set('#model-y',[y]);
  q('#model-x [data-clear-variables]').click();await pause();
  for(const name of x){
    all('#model-x [data-candidate]').find(input=>input.value===name).click();
    await pause();
  }
  q('#model-run').click();
  const formula=y+' ~ 1 + '+x.join(' + ');
  await wait(()=>q('#model-run:enabled')&&!q('#model-output .md-notice')&&
    q('#model-output h2 + p')?.textContent.startsWith(formula+' ·')&&
    all('#model-coefficients tbody tr').length===x.length+1&&
    all('#model-coefficients tbody tr').slice(1).every((r,i)=>r.cells[0].textContent===x[i]));
  const coefficients=all('#model-coefficients tbody tr').map(r=>[r.cells[0].textContent,...[1,2,4].map(j=>+r.cells[j].title)]);
  const metrics=Object.fromEntries(all('#model-output .md-metrics dt').map(el=>[el.textContent,+el.nextElementSibling.title]));
  const summary={formula:q('#model-output h2 + p').textContent.split(' · ')[0],y,x,coefficients,r2:metrics['R-squared'],adjusted:metrics['Adjusted R²'],df:metrics['Degrees of freedom']};
  if(link){
    const row=q('#model-rows tbody tr');
    summary.before=+root().dataset.count;
    summary.selected=[row.cells[0].title,+row.cells[1].title,+row.cells[2].title];
    row.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
    await wait(()=>+root().dataset.count===1&&q('#model-rows tbody tr').ariaSelected==='true');
  }
  return summary;
}

async function visitSpaceTimeMoran(h){
  await h.load('Oaxaca',570);
  await h.open('timeEditor','Time');
  const time=await h.study(exerciseTimeEditor,['p_PHA']);
  await h.close();
  await h.open('moranBi','Space');
  const moran=await h.study(exerciseMultivariateMoran,'moranBi',173);
  const orientation={};
  for(const [name,n] of [['serial',202],['neighbors',171],['space_time',173],['moran',173]]){
    orientation[name]={...await h.study(inspectSerialCorrelation,name,n),keys:await h.selected(n)};
  }
  await h.capture('orientation');
  const saved=await h.study(inspectSerialCorrelation,'save');
  await h.capture('space-time');
  await h.study(inspectSerialCorrelation,'commit');
  const table=await h.table(readCalculatedFields,saved.names,570);
  await h.closeAfterSave();
  await h.open('regression','Regression');
  const fits={};
  for(const [kind,y,...x] of [['serial','Z2020','Z2010'],['neighbors','W2020','W2010'],
    ['space_time','Z2020','W2010'],['moran','W2010','Z2020'],['joint','Z2020','Z2010','W2010']]){
    fits[kind]=await h.study(inspectSpaceTimeRegression,y,x,kind==='joint');
  }
  const keys=await h.selected(1);
  await h.capture('joint');
  await h.close();
  return {passed:true,time,moran,orientation,saved,table,fits,keys};
}
module.exports={visitSpaceTimeMoran};
