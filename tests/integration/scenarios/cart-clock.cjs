async function cartClock({call,toolbar,drive,menu,capture,save,reopen}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  for(const name of ['p_PJOB']){
    await call('geoda_time_group',{epoch,name,fields:[name+'00','',name+'10',name+'20'],labels:['2000','gap','2010','2020']});
  }
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const wait=async f=>{
    for(let i=0;i<480;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,24))}
    throw Error(String(f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const {view:{id}}=await call('geoda_view_open',{epoch,kind:'cartogram',fields:['p_PJOB00','p_PJOB00']});
  const current=async()=> (await state()).windows.find(w=>w.id===id&&w.ready);
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=cartogram] '+s);
    const wait=async f=>{
      for(let i=0;i<260;i++){if(f())return;await new Promise(r=>setTimeout(r,25))}
      throw Error(String(f));
    };
    const context=()=>q('svg[data-panel]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:210,clientY:80}));
    await wait(()=>q('svg[data-panel]'));
    context();
    await wait(()=>q('[data-cart-variables]'));
    q('[data-cart-variables]').click();
    await wait(()=>q('#cart-time-0'));
    for(const i of [0,1]){
      const select=q('#cart-time-'+i);
      if(!select.options[1].disabled||(i&&select.value!=='2'))throw Error('Missing period or match');
      select.value=String(i+2);
      select.dispatchEvent(new Event('change',{bubbles:true}));
      await wait(()=>q('#cart-time-'+i).value===String(i+2));
    }
    q('[data-cart-create]').click();
    await wait(()=>q('svg[data-panel]'));
  },'cartClock442');
  const v=await wait(async()=>{const w=await current();return w?.fields.join()==='p_PJOB10,p_PJOB20'&&w});
  const counts=v.summary.legend.map(c=>c.count).join();
  if(counts!=='2,140,143,143,142,0'||v.summary.inputLabels.join()!=='p_PJOB (2010),p_PJOB (2020)')throw Error(counts+' '+v.summary.inputLabels);
  const pin=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=cartogram] '+s);
    const wait=async f=>{
      for(let i=0;i<260;i++){if(f())return;await new Promise(r=>setTimeout(r,25))}
      throw Error(String(f));
    };
    q('svg[data-panel]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:210,clientY:80}));
    await wait(()=>q('[data-submenu="Time Variable Options"]'));
    q('[data-submenu="Time Variable Options"]').click();
    await wait(()=>q('[data-cart-follow]'));
    const x=q('[data-cart-follow="0"]'),y=q('[data-cart-follow="1"]');
    if(!x.checked||!y.checked)throw Error('Sync defaults');
    x.click();
    await wait(()=>!x.checked&&y.checked);
    if([x,y].some(el=>el.getBoundingClientRect().right>el.nextElementSibling.getBoundingClientRect().left))throw Error('Checkbox layout');
    return [x,y].map(el=>el.parentElement.innerText);
  },'cartClock442');
  if(capture)await capture('sync','[data-cart-follow]');
  if(menu&&process.env.CART_MENU_ONLY)return {pin};
  await wait(async()=> (await current())?.options.syncFields[0]===false);
  const seek=async index=>(await call('geoda_time_seek',{epoch,index})).windows.find(w=>w.id===id);
  async function rows(){
    const rows=[];
    for(let offset=0;offset<570;offset+=100)rows.push(...(await call('geoda_analysis_rows',{epoch,id,offset,limit:100})).rows);
    if(new Set(rows.map(r=>r.key)).size!==570)throw Error('Row keys');
    return rows;
  }
  const before=await rows();
  const held=await seek(1);
  if(held.fields.join()!==v.fields.join()||held.summary.missingPeriods[0]?.slot!==1)throw Error('Gap');
  const same=await seek(2);
  if(same.fields.join()!=='p_PJOB10,p_PJOB10'||same.summary.missingPeriods.length)throw Error('Step '+same.fields);
  const after=await rows();
  if(!after.some((r,i)=>r.category!==before[i].category)||after.some((r,i)=>JSON.stringify(r.circle)!==JSON.stringify(before[i].circle)))throw Error('Color step');
  const update=syncFields=>call('geoda_view_update',{epoch,id,syncFields});
  let rejected=false;
  try{await update([true,true,false])}catch{rejected=true}
  if(!rejected)throw Error('Too many flags');
  await update([true,false]);
  const last=await seek(3);
  if(last.fields.join()!=='p_PJOB20,p_PJOB10'||!(await rows()).some((r,i)=>r.circle.radius!==after[i].circle.radius))throw Error('Size step');
  await save(wait);
  await toolbar(()=>{
    document.querySelector('[data-tool=CLOSE]').click();
    document.querySelector('.close-workspace [value=close]').click();
  });
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  const maps=await wait(async()=>{
    const s=await state(),list=s.windows.filter(w=>w.kind==='cartogram'&&w.ready);
    return s.epoch!==epoch&&list.length===1&&list;
  });
  const [map]=maps;
  if(map.fields.join()!==last.fields.join()||map.options.syncFields.join()!=='true,false')throw Error('Lost time options');
  return {pin,held:held.summary.missingPeriods,step:same.fields,restored:map.fields,counts};
}
module.exports={cartClock};
