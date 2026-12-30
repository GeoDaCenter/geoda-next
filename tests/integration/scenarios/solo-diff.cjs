async function soloDiff({call,toolbar,menu,drive,capture,save,reopen}){
  const start=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>{localStorage.setItem('geoda-next.language','zh');window.dispatchEvent(new Event('geoda-next.language'))});
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<400;i++){
      const r=await f();if(r)return r;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error(String(f));
  };
  const epoch=start;
  const labels=['2000','2010','2020'];
  for(const name of ['p_P614NS','p_PJOB','p_PHA','p_CAR'])
    await call('geoda_time_group',{epoch,name,labels,fields:labels.map(v=>name+v.slice(-2))});
  await call('geoda_time_seek',{epoch,index:2});
  if(menu)menu('Space','diffLocal');
  else{
    await toolbar(()=>document.querySelector('[data-tool=lisa-menu]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=diffLocal]')));
    await toolbar(()=>document.querySelector('[data-command=diffLocal]').click());
  }
  const i=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=diffLocal] '+s);
    const wait=async f=>{for(let j=0;j<250;j++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f)+' '+q('[role=alert]')?.textContent)};
    await wait(()=>q('#lisa26-next'));q('#lisa26-next').click();
    await wait(()=>q('#lisa26-show-cluster'));q('#lisa26-show-cluster').click();
    await wait(()=>q('#lisa26-run').disabled);
    q('#lisa26-show-scatter').click();await wait(()=>!q('#lisa26-run').disabled);
    q('#lisa26-run').click();await wait(()=>q('[data-moran-i]'));
    if(q('[data-lisa-results]')||+q('[data-moran-bound]').dataset.moranBound!==7)throw Error('Unexpected LISA toolbar or scale');
    return Number(q('[data-moran-i]').dataset.moranI);
  },'soloDiff309');
  if(+i.toFixed(3)!==.198)throw Error('I '+i);
  const plots=async()=>(await state()).windows.filter(w=>w.kind==='moranDiff'&&w.ready);
  const a=await wait(async()=>(await plots())[0]);
  if(a.summary.i!==i||a.fields.join()!=='p_P614NS10,p_P614NS00'||(await state()).windows.some(w=>w.kind==='diffLocal'||w.sourceId===a.id))throw Error(JSON.stringify(a));
  if(capture)await capture('solo','.mor-root');
  const {view:k}=await call('geoda_view_open',{epoch,kind:'diffLocal',fields:['p_PHA20','p_PHA10'],cluster:false,significance:false,scatter:true,
    weights:'@knn',neighborCount:6,epsg:4326,metric:'km'});
  if(k.kind!=='moranDiff'||Math.abs(k.summary.i-.2856684529735372)>1e-11||k.options.neighborCount!==6)throw Error(JSON.stringify(k));
  const {view:v}=await call('geoda_view_update',{epoch,id:k.id,permutations:99,seed:123456789,line:'#ac3456'});
  if(v.summary.random.p!==.01||v.summary.i!==k.summary.i)throw Error(JSON.stringify(v));
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  await wait(async()=> (await plots()).length===2);
  const restored=await plots(),knn=restored.find(w=>w.options.weights==='@knn'),std=restored.find(w=>w.options.weights==='');
  if(knn?.summary.i!==v.summary.i||std?.summary.i!==i||knn.summary.random?.p!==.01||knn.options.line!=='#ac3456')throw Error(JSON.stringify(restored));
  return {i,axes:a.summary.axes,restored:restored.length,nearest:knn.summary.i,random:knn.summary.random.p};
}
module.exports={soloDiff};
