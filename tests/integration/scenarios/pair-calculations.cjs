async function calculatorPage(step){
  const q=s=>document.querySelector(s);
  const wait=async f=>{
    for(let i=0;i<500;i++){if(f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f)+' '+(q('.tool-error')?.textContent||q('#tools-ready')?.innerText?.slice(0,320)));
  };
  const click=async s=>{await wait(()=>q(s)?.matches(':enabled'));q(s).click();await new Promise(requestAnimationFrame)};
  const set=async(id,value)=>{
    const s='#calc-'+id;
    await wait(()=>q(s)?.matches(':enabled'));
    const el=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
    await new Promise(requestAnimationFrame);
    if(q(s)?.value!==value||q('#tools-apply:enabled'))throw Error('Stale '+s+' '+value);
  };
  const preview=async()=>{
    await click('#tools-preview');
    await wait(()=>q('#tools-apply:enabled')&&q('[data-preview]')?.rows.length);
    return Array.from(q('[data-preview]').rows,r=>[r.dataset.key,Number(r.cells[1].textContent)]);
  };
  if(step==='apply'){
    const epoch=q('[data-preview]').dataset.epoch;
    await click('#tools-apply');
    await wait(()=>q('tbody[data-epoch]')&&q('tbody[data-epoch]').dataset.epoch!==epoch&&q('#calculator-toggle'));
    return true;
  }
  await click('#calculator-toggle');
  await wait(()=>q('#tools-ready[data-ready=true]'));
  if(step==='shuffle'){
    await click('#calc-univariate');
    await set('field','Mix218');await set('operation','shuffle');await set('x','inc_zik_1q');
    await set('time-x','all');await click('#calc-fixed-shuffle');await set('shuffle-seed','218');
    await preview();return true;
  }
  await click('#calc-bivariate');await set('field','Diff218');
  if(q('#calc-operation').value!=='add'||q('#calc-a').value||q('#calc-b').value||q('#tools-preview:enabled'))throw Error('Defaults');
  await set('operation','power');await set('a','-2');await set('b','3');
  if((await preview()).some(r=>r[1]!==-8))throw Error('Odd integer exponent');
  await set('operation','subtract');await set('x','inc_zik_1q');await set('y','pop');
  await set('time-x','all');
  const formula=q('#calc-equation').textContent;
  if(!formula.startsWith('Diff218 = Cases (')||!formula.endsWith(') − pop'))throw Error(formula);
  return {title:q('#calc-bivariate').textContent,formula};
}
async function pair({call,toolbar,menu,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Ceara');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const fields=['inc_zik_1q','inc_zik_2q'];
  await call('geoda_time_group',{epoch,name:'Cases',fields,labels:['Q1','Q2']});
  const read=async(epoch,fields)=>(await call('geoda_table_read',{epoch,fields,limit:200})).rows;
  const original=await read(epoch,[...fields,'pop']);
  const calc=opts=>call('geoda_calculator',{epoch,...opts});
  for(const [op,a,b,expected] of [['add',2,3,5],['subtract',2,3,-1],['multiply',2,3,6],['divide',2,0,null],['power',-1,.5,null],['power',0,-1,null]]){
    if((await calc({op,a,b})).rows.some(r=>r.value!==expected))throw Error(op);
  }
  for(const bad of [{x:'pop',a:2,b:1},{x:'pop'},{x:'pop',b:1,y:'pop'}]){
    let rejected=false;
    try{await calc({op:'divide',...bad})}catch{rejected=true}
    if(!rejected)throw Error('Ambiguous operand');
  }
  await call('geoda_table_show',{epoch});
  const info=await drive('table',calculatorPage,'pair218');
  if(info.title!==(menu?'双变量':'Bivariate'))throw Error(info.title);
  if(capture)await capture('table');
  await drive('table',async()=>{
    document.querySelector('#tools-preview').click();
    for(let i=0;i<380;i++){
      if(document.querySelector('#tools-apply:enabled')&&document.querySelector('[data-preview] tr td:nth-of-type(2)'))return;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error(document.querySelector('#tools-ready').innerText.slice(0,260));
  },'preview');
  await drive('table',calculatorPage,'apply');
  const next=await state(),diff=next.time.groups.find(g=>g.name==='Diff218');
  const changed=await read(next.epoch,diff.fields);
  if(changed.some(({values},i)=>values.some((v,j)=>Math.abs(v-(original[i].values[j]-original[i].values[2]))>1e-9)))throw Error('Broadcast');
  await drive('table',calculatorPage,'shuffle');
  await drive('table',calculatorPage,'apply');
  const last=await state(),mixed=last.time.groups.find(g=>g.name==='Mix218');
  const rows=await read(last.epoch,mixed.fields);
  const pairs=rows=>rows.map(r=>r.values.slice(0,2).join(':'));
  const source=pairs(original),shuffled=pairs(rows);
  if(source.join()===shuffled.join()||source.sort().join()!==shuffled.sort().join())throw Error('Split histories');
  return {...info,fields:diff.fields,shuffle:mixed.fields,records:rows.length};
}
module.exports={pair};
