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
  if(!q('#calc-special[aria-pressed=true]')||q('#calc-operation').value!=='normal'||q('#calc-a').value!=='0'||+q('#calc-b').value!==1||
    q('#tools-preview:enabled')||q('#calc-target').value)throw Error('Initial state');
  const title=q('#calc-special').textContent;
  await click('#calc-add');
  if(q('#calc-position').value!=='first'||q('#calc-type').value!=='number')throw Error('Add defaults');
  await set('field','Num216');
  await set('b','0');
  if(!q('#tools-preview:disabled')||!q('[role=alert]'))throw Error('Deviation');
  await set('b','3');await set('a','70');
  await click('#calc-fixed');await set('seed','216');
  const normal=await preview();
  await set('operation','enumerate');
  if(q('#calc-seed')||q('#calc-a'))throw Error('Extra fields');
  const ranks=await preview();
  if(ranks.some((r,i)=>r[1]!==i+1))throw Error('Ranks');
  await set('operation','uniform');
  const uniform=await preview();
  if(uniform.some(r=>r[1]<0||r[1]>=1))throw Error('Not uniform');
  return {title,uniform,normal};
}
async function special({call,toolbar,drive,menu,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Guerry');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  await call('geoda_table_show',{epoch});
  const {title,uniform,normal}=await drive('table',calculatorPage,'special216');
  if(title!==(menu?'特殊函数':'Special'))throw Error(title);
  if(capture)await capture('table');
  const calc=args=>call('geoda_calculator',{epoch,...args});
  const compare=(rows,expected)=>{
    if(rows.length!==85||rows.some(({key,value,values},i)=>key!==expected[i][0]||Math.abs((values?.[0]??value)-expected[i][1])>1e-12))
      throw Error('Different draws');
  };
  compare((await calc({op:'normal',mean:70,deviation:3,seed:216})).rows,normal);
  compare((await calc({op:'uniform',seed:216})).rows,uniform);
  for(const opts of [{op:'normal',seed:1,deviation:0},{op:'uniform'},{op:'enumerate',seed:1}]){
    let rejected=false;
    try{await calc(opts)}catch{rejected=true}
    if(!rejected)throw Error('Invalid options accepted');
  }
  await drive('table',calculatorPage,'apply');
  const next=await call('geoda_workspace_state',{});
  if(next.columns[0]!=='Num216')throw Error('Missing assigned field');
  compare((await call('geoda_table_read',{epoch:next.epoch,fields:['Num216'],limit:100})).rows,uniform);
  const saved=await call('geoda_calculator',{epoch:next.epoch,op:'enumerate',sortField:'Num216',descending:true,field:'Rank216'});
  const ranks=await call('geoda_table_read',{epoch:saved.epoch,fields:['Num216','Rank216'],limit:100});
  if(ranks.rows.sort((a,b)=>b.values[0]-a.values[0]).some((r,i)=>r.values[1]!==i+1))throw Error('Sort order');
  return {title,normal:normal.slice(0,3),uniform:uniform.slice(0,3),rows:ranks.rows.length};
}
module.exports={special};
