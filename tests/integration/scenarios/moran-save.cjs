async function moranSave({menu,toolbar,drive,call,capture}){
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  const state=()=>call('geoda_workspace_state',{});
  async function wait(f){
    for(let i=0;i<350;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  }
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Space','moranEB');
  }else{
    await toolbar(()=>document.querySelector('[data-tool=moran-menu]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=moranEB]')));
    await toolbar(()=>document.querySelector('[data-command=moranEB]').click());
  }
  const message=await drive('study',async()=>{
    const q=s=>document.querySelector('.mor-root '+s);
    async function wait(f){
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('[role=alert]')?.textContent);
    }
    await wait(()=>q('#moran24-variable-0'));
    const warning=q('[data-moran-no-weights]')?.innerText;
    for(const [i,v] of ['UNEMP','TOT_POP'].entries()){
      const el=q('#moran24-variable-'+i);
      el.value=v;el.dispatchEvent(new Event('change',{bubbles:true}));
      await wait(()=>q('#moran24-variable-'+i).value===v);
    }
    q('#moran23-run').click();
    await wait(()=>q('[data-moran-i]'));
    q('#moran23-options').click();
    await wait(()=>q('#moran23-save'));
    q('#moran23-save').click();
    await wait(()=>q('#moran23-apply'));
    for(const id of ['standardized','lag','derived']){
      const row=q('[data-moran-output='+id+']');
      const box=row.querySelector('[type=checkbox]');
      if(!box.checked)throw Error(id);
      box.click();
      await wait(()=>row.querySelector('[type=text]').disabled);
    }
    if(!q('#moran23-apply').disabled)throw Error('Empty output');
    q('[data-moran-output=derived] input').click();
    await wait(()=>q('#moran23-apply:enabled'));
    return warning;
  },'moranSave283');
  if(!message?.includes(menu?'未找到空间权重':'No Weights Found'))throw Error('Weights notice '+message);
  if(capture)await capture('outputs','.mor-root');
  const view=await wait(async()=>(await state()).windows.find(w=>w.kind==='moranEB'&&w.ready));
  const expected=(await call('geoda_moran_results',{epoch,id:view.id})).rows;
  await drive('study',()=>document.querySelector('#moran23-apply').click(),'moranSave283');
  const changed=await wait(async()=>{const s=await state().catch(e=>{if(!/busy|StaleEpoch/i.test(e.message))throw e});
    return s?.columns.includes('MORAN_EB')&&s});
  if(changed.columns.includes('MORAN_STD')||changed.columns.includes('MORAN_LAG'))throw Error('Extra columns');
  epoch=changed.epoch;
  const {view:u}=await call('geoda_view_open',{epoch,kind:'moran',fields:['TOT_POP']});
  const results=args=>call('geoda_moran_results',{epoch,id:u.id,...args});
  const uni=(await results({})).rows;
  for(const args of [{outputs:['lag']},{fields:['L']},{fields:['L'],outputs:['derived']},
    {fields:['L','M'],outputs:['lag','lag']},{fields:['L','l'],outputs:['standardized','lag']}]){
    let rejected=false;
    try{await results(args)}catch{rejected=true}
    if(!rejected)throw Error(JSON.stringify(args));
  }
  const saved=await results({outputs:['lag'],fields:['LAG283']});
  const {rows}=await call('geoda_table_read',{epoch:saved.epoch,fields:['MORAN_EB','LAG283'],limit:100});
  if(rows.length!==77||rows.some(({key,values:[eb,lag]},i)=>key!==expected[i].key||eb!==expected[i].derived||lag!==uni[i].lag))throw Error('Row values');
  return {message,rows:rows.length,fields:['MORAN_EB',...saved.fields],rejected:5};
}
module.exports={moranSave};
