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

  await click('#calc-rates');
  const methods=Array.from(q('#calc-operation').options,el=>el.value);
  if(methods.join()!=='rate,risk,eb,spatialrate,spatialeb,ebstandard'||q('#calc-x').value||q('#calc-y').value||q('#calc-weights')||!q('#calc-open-weights'))throw Error('Defaults');
  await set('x','gdp');
  await set('y','pop');
  const raw=await preview();
  await set('operation','spatialrate');
  if(!q('#calc-weights')||q('#tools-preview:enabled'))throw Error('Missing weights');
  await set('operation','ebstandard');
  if(q('#calc-weights')||q('#calc-scale'))throw Error('EB standardization controls');
  await set('x','acu_mic_4q');
  await set('field','EB220');
  await preview();
  const values=Array.from(q('[data-preview]').rows,r=>[r.dataset.key,r.cells[1].textContent]);
  return {raw:raw[0],values,label:q('#calc-operation').selectedOptions[0].textContent};
}
async function tableRates({call,menu,toolbar,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Ceara');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  await call('geoda_table_show',{epoch});
  const {label,raw,values}=await drive('table',calculatorPage,'rates220');
  if(label!==(menu?'经验贝叶斯率标准化':'EB Rate Standardization'))throw Error(label);
  if(capture)await capture('table');
  const fields=['acu_mic_4q','pop'];
  const {rows}=await call('geoda_table_read',{epoch,fields:[...fields,'gdp'],limit:200});
  const calc=opts=>call('geoda_rate_calculate',{epoch,fields,kind:'ebstandard',...opts});
  const near=(a,b)=>a===b||a!=null&&b!=null&&Math.abs(a-b)<1e-10*Math.max(1,Math.abs(b));
  if(raw[0]!==rows[0].key||!near(raw[1],rows[0].values[2]/rows[0].values[1]))throw Error('Raw rate');
  const pairs=rows.map(r=>r.values).filter(([e,p])=>e!=null&&p>0);
  const sum=f=>pairs.reduce((s,r)=>s+f(...r),0);
  const pop=sum((e,p)=>p),mean=sum(e=>e)/pop;
  const variance=Math.max(0,(sum((e,p)=>p*(e/p-mean)**2)-mean*pairs.length)/pop);
  const expected=rows.map(({values:[e,p]})=>e==null?null:(e/p-mean)/Math.sqrt(variance+mean/p));
  if(expected.length!==184||pairs.length!==119||values.length!==100)throw Error('Sample');
  for(const offset of [0,100]){
    const page=await calc({offset,limit:100});
    for(const [i,{key,value}] of page.rows.entries()){
      if(key!==rows[offset+i].key||!near(value,expected[offset+i]))throw Error(key+' '+value);
      if(!offset&&(values[i][0]!==key||value!=null&&!near(+values[i][1],value)))throw Error('Preview '+key);
    }
  }
  for(const bad of [{kind:'spatialrate'},{kind:'spatialeb'},{rateScale:100},{weightsName:'unknown'}]){
    let rejected=false;try{await calc(bad)}catch{rejected=true}
    if(!rejected)throw Error(JSON.stringify(bad));
  }
  await drive('table',calculatorPage,'apply');
  const next=await call('geoda_workspace_state',{});
  const result=await calc({epoch:next.epoch,field:'EBcopy'});
  const saved=await call('geoda_table_read',{epoch:result.epoch,fields:['EB220','EBcopy'],limit:200});
  if(saved.rows.length!==184||saved.rows.some((r,i)=>r.key!==rows[i].key||r.values.some(v=>!near(v,expected[i]))))throw Error('Stored rates');
  return {label,raw,mean,variance,rows:expected.length,missing:expected.length-pairs.length};
}
module.exports={tableRates};
