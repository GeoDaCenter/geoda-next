async function randomPage(step){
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
  const replace=step==='replace';
  if(replace)await set('target','Draw383');
  else{
    await click('#calc-add');await set('field','Draw383');
    await set('type','integer');
  }
  await click('#calc-fixed');
  if(q('#calc-stream').value!=='classic')throw Error('Wrong stream');
  await set('seed','383');
  if(replace)await set('operation','uniform');
  if(!replace){
    await set('stream','splitmix');
    await click('#tools-preview');await wait(()=>q('#tools-apply:enabled'));
    await set('stream','classic');
    if(q('#tools-apply:enabled'))throw Error('Stale stream');
  }
  await click('#tools-preview');
  await wait(()=>q(replace?'#calc-confirm':'#tools-apply:enabled'));
  const values=Array.from(q('[data-preview]').rows,r=>Number(r.cells[1].textContent));
  if(values.length!==100||!values.every(Number.isInteger))throw Error('Integer preview');
  if(replace){
    if(values.some(Boolean))throw Error('Uniform integer');
    await set('confirm','Draw383');
  }
  return values;
}
async function classicRandom({call,toolbar,drive,menu,capture}){
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const calc=opts=>call('geoda_calculator',{epoch,seed:383,...opts});
  const stream=async op=>{
    const list=[];
    while(list.length<570){
      const {rows,stream}=await calc({op,offset:list.length});
      if(!rows.length||stream!=='classic')throw Error('Stream '+stream);
      list.push(...rows.map(r=>r.value));
    }
    return list;
  };
  const normal=await stream('normal'),uniform=await stream('uniform');
  if(normal.length!==570||uniform.length!==570)throw Error('Partial sample');
  const legacy=await calc({op:'uniform',seed:382,stream:'splitmix',limit:1});
  if(legacy.rows[0].value!==0.08284342447744297)throw Error('Previous preview');
  const read=async field=>{
    epoch=(await call('geoda_workspace_state',{})).epoch;
    const rows=[];
    for(let offset=0;offset<570;offset+=200)rows.push(...(await call('geoda_table_read',{epoch,fields:[field],offset,limit:200})).rows);
    if(rows.length!==570)throw Error('Missing rows');
    return rows.map(r=>r.values[0]);
  };
  await call('geoda_table_show',{epoch});
  const first=await drive('table',randomPage,'classicRandom383');
  if(first.some((v,i)=>v!==Math.trunc(normal[i])))throw Error('New integer preview');
  if(capture)await capture('table');
  await drive('table',randomPage,'apply');
  if((await read('Draw383')).some((v,i)=>v!==Math.trunc(normal[i])))throw Error('New integer');
  await drive('table',randomPage,'replace');
  await drive('table',randomPage,'apply');
  if((await read('Draw383')).some(v=>v!==0))throw Error('Overwrite integer');
  const created=await calc({op:'normal',integer:true,field:'Tool383',mean:-2,deviation:3});
  if(!created.integer||(await read('Tool383')).some((v,i)=>v!==Math.trunc(-2+3*normal[i])))throw Error('Tool truncation');
  return {normal,uniform,legacy:legacy.rows[0].value};
}
module.exports={classicRandom};
