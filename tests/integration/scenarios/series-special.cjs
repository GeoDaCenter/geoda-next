async function periodTarget(step){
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
  await set('target','p_CAR');
  const labels=Array.from(q('#calc-target-time').options,o=>o.text);
  if(q('#calc-target-time').value!=='p_CAR'||labels.slice(0,3).join()!=='2000,2010,2020')throw Error('Target years '+labels);
  await set('target-time','p_CAR10');
  await set('operation','enumerate');
  await click('#tools-preview');await wait(()=>q('#calc-confirm'));
  if(q('[data-preview]').rows[0].cells.length!==3)throw Error('Single target');
  await set('target-time','p_CAR');
  if(q('#calc-confirm')||q('#tools-apply:enabled'))throw Error('Stale review');
  await click('#tools-preview');await wait(()=>q('#calc-confirm'));
  const rows=Array.from(q('[data-preview]').rows,r=>Array.from(r.cells,c=>c.textContent));
  if(rows.length!==100||rows.some((r,i)=>r.length!==7||[1,3,5].some(j=>+r[j]!==i+1)))throw Error('Ranks '+rows[0]);
  await set('confirm','p_CAR10');
  if(!q('#tools-apply:disabled'))throw Error('Partial confirmation');
  await set('confirm','p_CAR');await wait(()=>q('#tools-apply:enabled'));
  return {labels,first:rows[0],changed:Number(q('#calc-review').dataset.changed)};
}
async function seriesSpecial({call,toolbar,menu,capture,drive}){
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const fields=['p_CAR00','p_CAR10','p_CAR20'],name='p_CAR';
  await call('geoda_time_group',{epoch,name,fields,labels:['2000','2010','2020']});
  const read=async()=>{
    const rows=[];
    for(let offset=0;offset<570;offset+=200)
      rows.push(...(await call('geoda_table_read',{epoch,offset,limit:200,fields})).rows);
    if(rows.length!==570)throw Error('Table length '+rows.length);
    return rows;
  };
  const original=await read(),state=()=>call('geoda_workspace_state',{});
  const calc=opts=>call('geoda_calculator',{epoch,resultGroup:name,op:'uniform',seed:382,...opts});
  const random=await calc({limit:4});
  if(random.rows.some(r=>new Set(r.values).size!==3||r.values.some(v=>v<0||v>=1)))throw Error('Repeated draws');
  for(const bad of [{confirm:'p_CAR10'},{confirm:name,limit:1},{field:'Bad'},{op:'z',x:'unknown-group'}]){
    let refused=false;
    try{await calc(bad)}catch{refused=true}
    if(!refused)throw Error('Accepted '+JSON.stringify(bad));
  }
  await call('geoda_table_show',{epoch});
  const info=await drive('table',periodTarget,'seriesSpecial382');
  if(capture)await capture('table');
  const p=await call('geoda_table_preview',{epoch,filter:'changed'});
  if(p.fields.join()!==fields.join()||p.rows[0].before.join()!==original[0].values.join()||p.rows[0].values.join()!=='1,1,1')throw Error('Preview mismatch');
  await drive('table',periodTarget,'apply');
  epoch=(await state()).epoch;
  const numbered=await read();
  if(numbered.some((r,i)=>r.values.some(v=>v!==i+1)))throw Error('Ranks not saved');
  const undo=async()=>{epoch=(await call('geoda_table_history',{epoch,action:'undo'})).epoch};
  await undo();
  if(JSON.stringify(await read())!==JSON.stringify(original))throw Error('Incomplete undo');
  const written=await calc({confirm:name});
  epoch=written.epoch;
  const generated=await read();
  if(random.rows.some((r,i)=>r.values.join()!==generated[i].values.join()))throw Error('Preview changed');
  await undo();
  if(JSON.stringify(await read())!==JSON.stringify(original))throw Error('Tool undo');
  return {info,cells:generated.length*3,first:random.rows[0],changed:written.changed};
}
module.exports={seriesSpecial};
