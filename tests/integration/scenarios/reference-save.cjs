async function referenceSave({call,toolbar,drive,menu,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Ceara');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<400;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  const {view}=await call('geoda_view_open',{epoch,kind:'eb',fields:['acu_zik_3q','pop_zikv'],
    classes:6,rateScale:100000,referenceRate:'rate'});
  const peer=await wait(async()=>(await state()).windows.find(w=>w.sourceId===view.id&&w.role==='referenceRate'&&w.ready));
  const read=async id=>{
    const rows=[];
    for(const offset of [0,100])rows.push(...(await call('geoda_analysis_rows',{epoch,id,offset,limit:100})).rows);
    return rows;
  };
  const raw=await read(peer.id),smoothed=await read(view.id);
  if(raw.length!==184||!raw.some((r,i)=>r.category!==smoothed[i].category&&r.value!==smoothed[i].value))throw Error('Uninformative sample');
  const act=step=>drive('study',async step=>{
    const q=s=>document.querySelector('[data-study=mapOutput] '+s);
    const wait=async f=>{
      for(let i=0;i<270;i++){if(f())return;await new Promise(r=>setTimeout(r,24))}
      throw Error(String(f)+' '+document.body.innerText.slice(-290));
    };
    if(step.endsWith(':submit')){
      q('[data-save-codes] button[type=submit]').click();
      return;
    }
    const category=step.endsWith(':categories');
    q('[data-rate-map]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:200,clientY:110}));
    const button='[data-reference-save='+(category?'categories':'values')+']';
    await wait(()=>q(button));
    q(button).click();
    await wait(()=>q('[data-save-codes][open]'));
    const input=q('[data-save-codes] input:not([type])');
    const field=input.value;
    const box=q('[data-save-codes] input[type=checkbox]');
    if(field!==(category?'CATEGORIES':'R_RAW_RT')||!box.checked)throw Error(field);
    box.click();
    await wait(()=>input.disabled&&q('[data-save-codes] [type=submit]').disabled);
    box.click();
    await wait(()=>!input.disabled);
    const title=q('[data-save-codes] h3').textContent;
    if(step.includes(':cancel')){
      q('[data-save-codes] [type=button]').click();
      await wait(()=>!q('[data-save-codes]'));
    }
    return {field,title};
  },'referenceSave400:'+step);
  await act(menu?'cancel:categories':'cancel:values');
  const untouched=await state();
  if(untouched.epoch!==epoch||![peer.id,view.id].every(id=>untouched.windows.some(w=>w.id===id&&w.ready)))throw Error('Cancel');
  const {field,title}=await act(menu?'values':'categories');
  if(!title.includes(menu?'保存率':'Save Categories'))throw Error(title);
  if(capture)await capture('raw','[data-save-codes][open]');
  await act('submit');
  const next=await wait(async()=>{
    try{const s=await state();return s.epoch!==epoch&&s.epoch}
    catch(e){if(!/Workspace is busy|StaleEpoch/.test(e.message))throw e}
  });
  const result=[];
  for(const offset of [0,100])result.push(...(await call('geoda_table_read',{epoch:next,fields:[field],offset,limit:100})).rows);
  if(result.length!==184||result.some(({key,values:[v]},i)=>key!==raw[i].key||
    (menu?Math.abs(Number(v)-raw[i].value)>1e-6:Number(v)!==raw[i].category)))throw Error('Saved parent output');
  return {field,title,rows:result.length};
}
module.exports={referenceSave};
