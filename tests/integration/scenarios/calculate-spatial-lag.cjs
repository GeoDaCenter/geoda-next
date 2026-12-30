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
  if(step==='loaded'){
    await wait(()=>q('#calc-weights')?.value==='K4'&&q('#lag69-formula'));
    if(q('#calc-x').value!=='Litercy'||q('#calc-field').value!=='W_Litercy')throw Error('Lost source variable');
    const first=async()=> (await preview())[0][1];
    const mean=await first();
    await click('#calc-standard');
    const sum=await first();
    await click('#calc-diagonal');
    const windowSum=await first();
    await click('#calc-median');
    if(!q('#calc-standard:disabled')||!q('#calc-diagonal:disabled')||q('#calc-diagonal').checked||q('#calc-standard').checked)throw Error('Median locks');
    const median=await first();
    await click('#calc-median');
    if(!q('#calc-standard').checked||q('#calc-diagonal').checked)throw Error('Reset defaults');
    await click('#calc-diagonal');
    const window=await first();
    await click('#lag69-detail');
    await wait(()=>q('#lag69-summary')&&document.querySelectorAll('[data-term69]').length===5);
    const detail=q('.lag69 [role=table]');
    const cols=Array.from(detail.querySelectorAll('[role=columnheader]'),c=>c.getBoundingClientRect());
    if(cols.length!==5||getComputedStyle(detail).display!=='table'||cols.some((c,i)=>i&&c.left<cols[i-1].right-1))
      throw Error('Lag columns overlap');
    await click('#lag69-neighbors');
    return {mean,sum,windowSum,median,window};
  }
  await click('#calculator-toggle');
  await wait(()=>q('#tools-ready[data-ready=true]'));
  await click('#calc-lag');
  if(q('#calc-x').value||q('#calc-weights').value||!q('#calc-standard').checked||q('#calc-diagonal').checked||q('#calc-median').checked)throw Error('Defaults');
  await set('x','Litercy');
  if(q('#tools-preview:enabled'))throw Error('No weights');
  const label=q('#calc-open-weights').textContent;
  await click('#calc-open-weights');
  return label;
}
async function spatialLag({call,toolbar,menu,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Guerry');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  await call('geoda_table_show',{epoch});
  const state=()=>call('geoda_workspace_state',{});
  const label=await drive('table',calculatorPage,'open');
  if(label!==(menu?'权重管理器':'Weights Manager'))throw Error(label);
  const wait=async f=>{
    for(let i=0;i<300;i++){const r=await f();if(r)return r;await new Promise(r=>setTimeout(r,30))}
    throw Error(String(f));
  };
  const manager=await wait(async()=>(await state()).windows.find(w=>w.kind==='weights22'));
  await call('geoda_weights',{epoch,action:'create',kind:'knn',k:4,name:'K4'});
  await call('geoda_view_close',{epoch,id:manager.id});
  const results=await drive('table',calculatorPage,'loaded');
  await wait(async()=>(await state()).selectedCount===4);
  if(capture)await capture('table');
  const {rows}=await call('geoda_table_read',{epoch,fields:['Litercy'],limit:100});
  const own=rows[0],key=own.key;
  const {neighbors}=await call('geoda_weights',{epoch,action:'inspect',key});
  const v=rows.filter(r=>neighbors.includes(r.key)).map(r=>r.values[0]).sort((a,b)=>a-b);
  const sum=v.reduce((a,b)=>a+b,0),windowSum=sum+own.values[0];
  const expected={mean:sum/4,sum,windowSum,median:(v[1]+v[2])/2,window:windowSum/5};
  const lag=opts=>call('geoda_spatial_lag',{epoch,x:'Litercy',...opts});
  for(const [name,opts] of Object.entries({mean:{},sum:{standard:false},windowSum:{standard:false,diagonal:true},window:{diagonal:true},median:{median:true}})){
    const d=await lag({...opts,weightId:key});
    if(results[name]!==expected[name]||d.result!==expected[name]||d.total!==(opts.diagonal?5:4))throw Error(name+' '+JSON.stringify({results,expected,d}));
  }
  const preview=await lag({diagonal:true});
  await drive('table',calculatorPage,'apply');
  const saved=await call('geoda_table_read',{epoch:(await state()).epoch,fields:['W_Litercy'],limit:100});
  if(saved.rows.some((r,i)=>r.values[0]!==preview.rows[i].value))throw Error('Lag changed');
  return {label,results,neighbors,rows:saved.rows.length};
}
module.exports={spatialLag};
