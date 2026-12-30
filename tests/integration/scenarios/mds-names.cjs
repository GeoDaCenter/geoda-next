async function mdsNames({menu,call,toolbar,drive,capture,save,reopen}){
  const wait=async f=>{
    for(let i=0;i<400;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  const state=()=>wait(async()=>{
    try{return await call('geoda_workspace_state',{})}
    catch(e){if(!/StaleEpoch|Workspace is busy|active layer changed/i.test(e.message))throw e}
  });
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const fields=['TOT_POP','WHITE','UNEMP'];
  const open=async()=> (await call('geoda_view_open',{epoch,kind:'mds',fields,dimensions:2})).view;
  const plots=async n=>wait(async()=>{
    const s=await state();
    const list=s.windows.filter(w=>w.kind==='mds'&&w.ready);
    return s.epoch===epoch&&list.length===n&&list;
  });
  const name=w=>w.summary.axisLabels?.join();
  await open();
  await drive('study',async()=>{
    const q=s=>document.querySelector('.atool '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f));
    };
    await wait(()=>q('[data-mds-save]'));
    q('[data-mds-save]').click();
    await wait(()=>q('[data-score-dialog][open]'));
    for(const [i,v] of ['AX415','AY415'].entries()){
      const input=q('[data-mds-field="'+i+'"]');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,v);
      input.dispatchEvent(new Event('input',{bubbles:true}));
    }
    await wait(()=>!q('[data-mds-apply]').disabled);
    q('[data-mds-apply]').click();
  },'mdsNames415');
  epoch=await wait(async()=>{const s=await state();return s.epoch!==epoch&&s.epoch});
  const [first]=await plots(1);
  if(name(first)!=='AX415,AY415')throw Error('Source '+JSON.stringify(first).slice(0,580));
  await drive('study',async()=>{
    const svg=document.querySelector('.atool [data-embedding-plot]');
    if(svg?.getAttribute('aria-label')!=='AX415 × AY415')throw Error('SVG axis captions');
  },'mdsNames415');
  if(capture)await capture('named','[data-embedding-plot]');
  const second=await open();
  const saved=await call('geoda_embedding_save',{epoch,id:second.id,indices:[2,1],fields:['MY415','MX415'],reverse:[2]});
  epoch=saved.epoch;
  const list=await plots(2);
  const expected=['AX415,AY415','MX415,−MY415'].sort().join('/');
  if(list.map(name).sort().join('/')!==expected)throw Error('Window ownership '+JSON.stringify(list.map(name)));
  const values=await call('geoda_table_read',{epoch,fields:['AX415','AY415','MX415','MY415'],limit:77});
  if(values.rows.length!==77||values.rows.some(({values:[x,y,a,b]})=>x!==a||y!==-b))throw Error('Sign mismatch');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  epoch=(await state()).epoch;
  const restored=await plots(2);
  if(restored.map(name).sort().join('/')!==expected)throw Error('Names lost');
  const {view}=await call('geoda_view_update',{epoch,id:restored[0].id,fields:fields.slice().reverse()});
  if(name(view))throw Error('Old names after refit');
  return {names:restored.map(name),rows:values.rows.length};
}
module.exports={mdsNames};
