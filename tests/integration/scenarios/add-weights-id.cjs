async function idPage(step){
  const q=s=>document.querySelector('.wm22 '+s);
  const wait=async f=>{
    for(let i=0;i<450;i++){if(f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f)+' '+document.body.innerText.slice(-720));
  };
  const click=async s=>{await wait(()=>q(s)?.matches(':enabled'));q(s).click();await new Promise(requestAnimationFrame)};
  const set=async(s,v)=>{
    await wait(()=>q(s)?.matches(':enabled'));
    const el=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);
    el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
    await new Promise(requestAnimationFrame);
  };
  if(step.endsWith(':save')){
    q('#weights-id-create').click();
    return true;
  }
  if(step.endsWith(':resume')){
    await wait(()=>q('#weights22-id')?.value==='POLY_ID'&&q('#weights22-create:enabled'));
    if(!q('#weights22-rook:checked')||q('#weights22-name').value!=='Rook391'||q('#weights22-order').value!=='2')throw Error('Lost draft');
    await click('#weights22-add-id');
    await wait(()=>q('#weights-id-create:disabled')&&q('#weights-id-list').options[0].textContent==='POLY_ID');
    await click('#weights-id-cancel');
    await click('#weights22-create');
    await wait(()=>q('#weights22-active')?.value==='Rook391'&&document.querySelector('.wm22[data-weights=Rook391]'));
    await wait(()=>q('[data-open=histogram]:enabled'));
    if(q('.wm-chart'))throw Error('Unexpected embedded histogram');
    return true;
  }
  await click('#weights22-new');
  await set('#weights22-id','area_num_1');await click('#weights22-rook');
  await set('#weights22-order','2');await set('#weights22-name','Rook391');
  await click('#weights22-add-id');
  await wait(()=>q('#weights-id-dialog[open]'));
  if(q('#weights-id-name').value!=='POLY_ID'||q('#weights-id-list').size!==7)throw Error('Defaults');
  for(const name of ['','tot_pop','geometry',' name']){
    await set('#weights-id-name',name);
    if(!q('#weights-id-create:disabled'))throw Error('Invalid ID '+name);
  }
  await set('#weights-id-name','POLY_ID');
  return q('#weights-id-title').innerText;
}
async function addWeightsId({call,toolbar,menu,drive,capture}){
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  const state=()=>call('geoda_workspace_state',{});
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));menu('Tools','weights22');
  }else{
    await toolbar(()=>document.querySelector('[data-menu=Tools]').click());
    await toolbar(()=>document.querySelector('[data-command=weights22]').click());
  }
  const step=part=>drive('study',idPage,'addWeightsId391:'+part);
  const title=await step('open');
  if(title!==(menu?'新增 ID 变量':'Add New ID Variable'))throw Error(title);
  if(capture)await capture('id','#weights-id-dialog');
  const refresh=async()=>{
    for(let i=0;i<300;i++){
      let next;
      try{next=(await state()).epoch}
      catch(e){if(!/Workspace is busy|StaleEpoch/.test(e.message))throw e}
      if(next&&next!==epoch){epoch=next;return}
      await new Promise(r=>setTimeout(r,35));
    }
    throw Error('Field not added');
  };
  await step('save');
  await refresh();
  await step('resume');
  const weights=opts=>call('geoda_weights',{epoch,...opts});
  const check=async field=>{
    const {format}=await call('geoda_table_properties',{epoch,field});
    const {rows}=await call('geoda_table_read',{epoch,fields:[field],limit:100});
    if(format.kind!=='integer'||rows.length!==77||rows.some((r,i)=>r.values[0]!==i+1))throw Error(field);
    return rows.map(r=>r.key);
  };
  const keys=await check('POLY_ID');
  const matrix=await weights({action:'inspect',name:'Rook391'});
  if(matrix.entry.id!=='POLY_ID'||matrix.entry.params.order!==2||matrix.rows.some((r,i)=>r.key!==String(i+1)))throw Error(JSON.stringify(matrix.entry));
  for(const bad of [{field:'POLY_ID'},{field:'ID391',name:'Rook391'}]){
    let blocked=false;
    try{await weights({action:'addId',...bad})}catch{blocked=true}
    if(!blocked)throw Error('Duplicate or conflicting ID');
  }
  const result=await weights({action:'addId',field:'ID391'});
  epoch=result.epoch;
  if(result.written!==77||JSON.stringify(await check('ID391'))!==JSON.stringify(keys))throw Error('Row order');
  const queen=await weights({action:'preview',kind:'queen',idField:'ID391'});
  if(queen.entry.id!=='ID391'||queen.rows.length!==77)throw Error('Matrix');
  return {title,rows:result.written,rook:matrix.entry.summary.links,queen:queen.entry.summary.links};
}
module.exports={addWeightsId};
