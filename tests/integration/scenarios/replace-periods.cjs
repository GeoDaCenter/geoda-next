async function groupPage(step){
  const q=s=>document.querySelector(s);
  const wait=async f=>{
    for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f)+' '+(q('.tool-error')?.textContent||q('#tools-ready')?.innerText?.slice(0,270)));
  };
  const click=async s=>{await wait(()=>q(s)?.matches(':enabled'));q(s).click();await new Promise(requestAnimationFrame)};
  const set=async(id,value)=>{
    const sel='#calc-'+id;
    await wait(()=>q(sel)?.matches(':enabled'));
    const el=q(sel);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
    await new Promise(requestAnimationFrame);
    if(q(sel)?.value!==value)throw Error('Not set '+sel+' '+value);
  };
  if(step==='apply'){
    const epoch=q('[data-preview]').dataset.epoch;
    await click('#tools-apply');
    await wait(()=>q('tbody[data-epoch]')&&q('tbody[data-epoch]').dataset.epoch!==epoch&&q('#calculator-toggle'));
    return true;
  }
  await click('#calculator-toggle');
  await wait(()=>q('#tools-ready[data-ready=true]'));
  await click('#calc-univariate');
  await set('target','p_CAR');await set('target-time','p_CAR10');
  await set('x','p_PHA00');await set('time-x','all');
  if(!q('#tools-preview:disabled')||!q('#tools-ready [role=alert]'))throw Error('Single output mismatch');
  const warning=q('#tools-ready [role=alert]').textContent;
  await set('target-time','p_CAR');
  await click('#tools-preview');await wait(()=>q('#calc-review'));
  const one=Array.from(q('[data-preview]').rows[0].cells,c=>c.textContent);
  await click('#calc-bivariate');
  await set('x','p_PHA00');await set('time-x','all');await set('b','2');
  const formula=q('#calc-equation').textContent;
  if(!formula.startsWith('p_CAR (')||!formula.includes(' = p_PHA (')||!formula.endsWith(' + 2'))throw Error(formula);
  await click('#tools-preview');await wait(()=>q('#calc-review'));
  const two=Array.from(q('[data-preview]').rows[0].cells,c=>c.textContent);
  await set('confirm','p_CAR');await wait(()=>q('#tools-apply:enabled'));
  return {one,two,formula,warning};
}
async function replacePeriods({call,toolbar,drive,menu,capture}){
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const labels=['2000','2010','2020'],cols=name=>labels.map(y=>name+y.slice(2));
  for(const name of ['p_CAR','p_PHA'])await call('geoda_time_group',{epoch,name,labels,fields:cols(name)});
  const state=()=>call('geoda_workspace_state',{});
  const read=async()=>{
    const rows=[];
    for(let offset=0;offset<570;offset+=200)
      rows.push(...(await call('geoda_table_read',{epoch,offset,limit:200,fields:[...cols('p_CAR'),...cols('p_PHA')]})).rows);
    if(rows.length!==570)throw Error('Records');
    return rows.map(r=>r.values);
  };
  const orig=await read();
  const calc=options=>call('geoda_calculator',{epoch,resultGroup:'p_CAR',...options});
  const check=(x,y)=>{if(!Number.isFinite(x)||Math.abs(x-y)>1e-10)throw Error(x+' expected '+y)};
  const result=await calc({op:'subtract',x:'p_CAR',y:'p_PHA',limit:10});
  for(const [i,row] of result.rows.entries())row.values.forEach((v,j)=>check(v,orig[i][j]-orig[i][j+3]));
  const pinned=await calc({op:'add',x:'p_PHA10',b:2,limit:1});
  pinned.rows[0].values.forEach(v=>check(v,orig[0][4]+2));
  await call('geoda_table_show',{epoch});
  const info=await drive('table',groupPage,'replacePeriods384');
  for(let i=0;i<3;i++){
    check(+info.one[1+i*2],orig[0][3+i]);
    check(+info.two[1+i*2],orig[0][3+i]+2);
  }
  if(capture)await capture('table');
  await drive('table',groupPage,'apply');
  epoch=(await state()).epoch;
  const after=await read();
  for(const [i,row] of after.entries())for(let j=0;j<3;j++)check(row[j],orig[i][3+j]+2);
  epoch=(await calc({op:'negate',x:'p_CAR',confirm:'p_CAR'})).epoch;
  for(const [i,row] of (await read()).entries())for(let j=0;j<3;j++)check(row[j],-after[i][j]);
  epoch=(await call('geoda_table_history',{epoch,action:'undo'})).epoch;
  if(JSON.stringify(after)!==JSON.stringify(await read()))throw Error('Undo');
  await call('geoda_time_group',{epoch,name:'p_PHA',fields:['p_PHA00','','p_PHA20'],labels,replace:true});
  let blocked=false;
  try{await calc({op:'assign',x:'p_PHA',confirm:'p_CAR'})}catch(e){blocked=/missing/.test(e.message)}
  if(!blocked||JSON.stringify(after)!==JSON.stringify(await read()))throw Error('Incomplete source');
  return {info,cells:after.length*3,blocked};
}
module.exports={replacePeriods};
