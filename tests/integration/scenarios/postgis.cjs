// Run inside tests/integration/postgis.sh. All values refer to its disposable role.
async function postgis({call,toolbar,source=toolbar,capture,save,reopen}){
  const wait=async(f,label)=>{
    for(let i=0;i<430;i++){if(await f())return;await new Promise(r=>setTimeout(r,30))}
    throw Error('PostGIS '+label);
  };
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')),'toolbar');
  if(capture)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  for(const args of [{source:'file',driver:'postgis'},{source:'database',password:'refuse'}]){
    let rejected=false;
    try{await call('geoda_connect_source',args)}catch{rejected=true}
    if(!rejected)throw Error('Invalid request accepted');
  }
  const result=await call('geoda_connect_source',{source:'database',driver:'postgis'});
  if(!result.awaitingInput||result.driver!=='postgis')throw Error('Unexpected automatic connection');
  await wait(()=>source(()=>!!document.querySelector('#postgis-host')),'database page');
  const options=await source(async()=>{
    const q=s=>document.querySelector(s);
    const tick=()=>new Promise(r=>setTimeout(r,24));
    const wait=async f=>{
      for(let i=0;i<350;i++){if(f())return;await tick()}
      throw Error('Connect '+q('[role=alert]')?.textContent);
    };
    const set=async(k,v)=>{
      const el=q('#postgis-'+k);
      if(el.readOnly){if(el.value!==v)throw Error('Server target');return}
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,v);
      el.dispatchEvent(new Event('input',{bubbles:true}));
      await tick();
    };
    if(q('#database-type').value!=='postgis'||q('#postgis-password').type!=='password')throw Error('Connection form');
    q('#connect-open').click();
    await wait(()=>q('[role=alert]'));
    if(!/端口|database name/.test(q('[role=alert]').textContent))throw Error('Missing input');
    for(const [k,v] of Object.entries({host:'127.0.0.1',port:'49632',database:'postgres',user:'reader332',password:'fixture-only-332'}))await set(k,v);
    const list=async()=>{
      q('#connect-open').click();await tick();
      await wait(()=>q('#postgis-layer')||q('[role=alert]'));
      if(q('[role=alert]'))throw Error(q('[role=alert]').textContent);
    };
    await list();
    q('#postgis-back').click();await tick();
    if(q('#postgis-user').value!=='reader332')throw Error('Cancel');
    await list();
    const options=Array.from(q('#postgis-layer').options,o=>o.value);
    if(options.length!==2||!options[0].includes('Cities 332')||!options[1].includes('zones'))throw Error('Layer list');
    return options;
  });
  if(capture)await capture('connect');
  await source(()=>document.querySelector('#postgis-layer option:checked').dispatchEvent(new MouseEvent('dblclick',{bubbles:true})));
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')),'open');
  const check=async()=>{
    const state=await call('geoda_workspace_state',{});
    if(/reader332|fixture-only-332|49632/.test(JSON.stringify(state)))throw Error('Connection leaked');
    const {epoch}=state;
    const info=await call('geoda_project_info',{epoch});
    if(info.records!==5||info.boundsWgs84.some((v,i)=>Math.abs(v-[-93,33,-89,37][i])>1e-7))throw Error(JSON.stringify(info));
    const rows=(await call('geoda_table_read',{epoch,fields:['id','name','people'],limit:6})).rows;
    if(rows.length!==5||rows.some(({values:[id,label,count]})=>label!=='城市 '+id||count!==100*id))throw Error(JSON.stringify(rows));
    return {rows,info};
  };
  const initial=await check();
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));

  const restored=await check();
  if(JSON.stringify(initial.rows)!==JSON.stringify(restored.rows))throw Error('Keys');
  return {options,...restored};
}
module.exports={postgis};
