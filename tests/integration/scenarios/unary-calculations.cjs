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
  await click('#calc-univariate');await set('field','Mad217');
  const list=Array.from(q('#calc-operation').options,o=>o.value);
  if(q('#calc-x').value||q('#calc-a').value||q('#tools-preview:enabled')||
    list.join()!=='assign,negate,invert,sqrt,log10,ln,center,z,shuffle,mad,adjust,range')throw Error('Univariate defaults '+list);
  await set('a','42');
  if((await preview()).some(r=>r[1]!==42))throw Error('Constant');
  await set('x','acu_mic_4q');await set('operation','z');await click('#tools-preview');
  await wait(()=>q('.tool-error')&&q('#tools-apply:disabled'));
  const error=q('.tool-error').textContent;
  await set('operation','mad');await preview();
  if(q('#calculation96 [data-missing]')?.dataset.missing!=='65')throw Error('Dropped nulls');
  return {error,title:q('#calc-univariate').textContent};
}
async function unary({call,menu,toolbar,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Ceara');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  await call('geoda_table_show',{epoch});
  const status=await drive('table',calculatorPage,'unary217');
  if(status.title!==(menu?'单变量':'Univariate')||!status.error.includes(menu?'缺失':'missing'))throw Error(JSON.stringify(status));
  if(capture)await capture('table');
  const x='acu_mic_4q';
  const source=(await call('geoda_table_read',{epoch,fields:[x,'pop'],limit:200})).rows;
  const calc=opts=>call('geoda_calculator',{epoch,...opts});
  const near=(a,b)=>a===b||a!=null&&b!=null&&Math.abs(a-b)<1e-10*Math.max(1,Math.abs(b));
  const values=source.map(r=>r.values[0]),valid=values.filter(x=>x!==null);
  const avg=a=>a.reduce((s,v)=>s+v,0)/a.length;
  const mean=avg(valid),mad=avg(valid.map(x=>Math.abs(x-mean)));
  const pop=source.map(r=>r.values[1]),mu=avg(pop);
  const sd=Math.sqrt(pop.reduce((s,v)=>s+(v-mu)**2,0)/(pop.length-1));
  const expected={assign:v=>v,negate:v=>-v,invert:v=>v?1/v:null,sqrt:v=>Math.sqrt(v),log10:v=>v?Math.log10(v):null,
    ln:v=>v?Math.log(v):null,center:v=>v-mu,z:v=>(v-mu)/sd,mad:v=>(v-mean)/mad,adjust:v=>v/46,range:v=>v/46};
  for(const [op,f] of Object.entries(expected)){
    const full=['center','z'].includes(op);
    const {rows}=await calc({op,x:full?'pop':x});
    if(rows.some(({key,value},i)=>key!==source[i].key||!near(value,!full&&values[i]==null?null:f(full?pop[i]:values[i]))))throw Error(op);
  }
  const {shuffled}=await import('../../../apps/shared/calculator-operations.ts');
  const keys=source.map(r=>r.key);
  const mixed=shuffled({keys,sourceKeys:keys,values},{mode:'univariate',op:'shuffle',fixedShuffle:true,shuffleSeed:'217'});
  const {rows}=await calc({op:'shuffle',x,seed:217});
  if(rows.some((r,i)=>r.value!==mixed.values[i]))throw Error('Shuffle seed changed');
  for(const bad of [{op:'center',x},{op:'assign',x,a:1},{op:'z',a:3},{op:'shuffle',x}]){
    let rejected=false;try{await calc(bad)}catch{rejected=true}
    if(!rejected)throw Error('Unsafe '+bad.op);
  }
  await drive('table',calculatorPage,'apply');
  const next=await call('geoda_workspace_state',{});
  const saved=await call('geoda_table_read',{epoch:next.epoch,fields:['Mad217'],limit:200});
  if(saved.rows.some((r,i)=>!near(r.values[0],values[i]==null?null:expected.mad(values[i]))))throw Error('Saved MAD');
  return {title:status.title,expectedWarning:status.error,mean,mad,missing:values.length-valid.length,rows:values.length};
}
module.exports={unary};
