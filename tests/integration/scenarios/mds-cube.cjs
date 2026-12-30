async function mdsCube({menu,call,toolbar,drive,capture,save,reopen}){
  const wait=async f=>{
    for(let i=0;i<500;i++){const r=await f();if(r)return r;await new Promise(r=>setTimeout(r,24))}
    throw Error(String(f));
  };
  const state=()=>wait(async()=>{
    try{return await call('geoda_workspace_state',{})}
    catch(e){if(!/StaleEpoch|Workspace is busy|active layer changed/i.test(e.message))throw e}
  });
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const fields=['ALTID','ppov_10','ppov_20'];
  const {view}=await call('geoda_view_open',{epoch,kind:'mds',fields,dimensions:3});
  const invalid=await call('geoda_embedding_save',{epoch,id:view.id,indices:[3,1],fields:['ZA','XA'],open3d:true})
    .then(()=>false,e=>/all three/.test(e.message));
  if(!invalid||(await state()).epoch!==epoch)throw Error('Partial cube');
  await drive('study',async()=>{
    const q=s=>document.querySelector('.atool '+s);
    const wait=async f=>{for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
    await wait(()=>q('[data-mds-save]'));
    q('[data-mds-save]').click();
    await wait(()=>q('[data-score-dialog][open]'));
    const open=q('[data-mds-open3d]'),include=q('[data-mds-include="1"]');
    if(!open.checked||!open.parentElement.textContent.includes(window.study?'三维散点图':'3D Scatter Plot'))throw Error('Checkbox');
    include.click();await wait(()=>open.disabled&&!open.checked);
    include.click();await wait(()=>!open.disabled&&open.checked);
    for(const [i,v] of ['MX452','MY452','MZ452'].entries()){
      const input=q('[data-mds-field="'+i+'"]');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,v);
      input.dispatchEvent(new Event('input',{bubbles:true}));
    }
    await wait(()=>!q('[data-mds-apply]').disabled);
    q('[data-mds-apply]').click();
  },'mdsCube452:save');
  epoch=await wait(async()=>{const s=await state();return s.epoch!==epoch&&s.epoch});
  const windows=async n=>wait(async()=>{
    const s=await state(),cubes=s.windows.filter(w=>w.kind==='3d'&&w.ready);
    const fit=s.windows.find(w=>w.kind==='mds'&&w.ready);
    return s.epoch===epoch&&cubes.length===n&&fit&&{cubes,fit};
  });
  const {cubes:[cube],fit}=await windows(1);
  if(cube.fields.join()!=='MX452,MY452,MZ452')throw Error('Axis labels');
  await drive('study',async()=>{
    const q=s=>document.querySelector('.m20[data-explore="3d"] '+s);
    q('[data-project="2"]').click();q('[data-cube-select]').click();
    const brushing=()=>q('[data-cube-axis=size0]').disabled||q('.cube165').dataset.editing!=='false';
    for(let i=0;i<250&&brushing();i++)await new Promise(r=>setTimeout(r,20));
    if(!q('[data-project="2"]').checked||brushing())throw Error('Projection or brush');
  },'mdsCube452:plot');
  if(capture)await capture('dimensions','.m20[data-explore="3d"]');
  const second=await call('geoda_embedding_save',{epoch,id:fit.id,indices:[3,1,2],fields:['Z452','X452','Y452'],reverse:[1],open3d:true});
  epoch=second.epoch;
  const pair=await windows(2);
  if(second.plotFields.join()!=='X452,Y452,Z452'||!pair.cubes.some(c=>c.fields.join()===second.plotFields.join()))throw Error('Reordered axes');
  const values=await call('geoda_table_read',{epoch,fields:[...cube.fields,...second.plotFields],limit:100});
  if(values.rows.length!==100||values.rows.some(({values:[x,y,z,u,v,w]})=>Math.abs(x+u)+Math.abs(y-v)+Math.abs(z-w)>1e-7))throw Error('Sign or axis mismatch');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  epoch=(await state()).epoch;
  const restored=await windows(2);
  if(!restored.cubes.find(c=>c.fields[0]==='MX452')?.options.projectTo.includes(2))throw Error('Lost 3D projection');
  return {fields:restored.cubes.map(c=>c.fields),rows:values.rows.length};
}
module.exports={mdsCube};
