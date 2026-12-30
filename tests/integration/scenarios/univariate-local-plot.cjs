async function localUniPlot({call,toolbar,menu,drive,capture,save,reopen}){
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<400;i++){const r=await f();if(r)return r;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f)+' '+JSON.stringify((await state()).windows.map(w=>[w.id,w.kind,w.role,w.ready,w.plotKind])));
  };
  const weights=args=>call('geoda_weights',{epoch,...args});
  await weights({action:'create',kind:'knn',k:4,idField:'area_num_1',name:'K4'});
  await weights({action:'create',kind:'inclusive',matrices:['K4'],name:'Chicago370'});
  const recipe={kind:'lisa26',fields:['TOT_POP'],weights:'Chicago370',scatter:true};
  const {view}=await call('geoda_view_open',{epoch,...recipe,cluster:true,significance:true,permutations:999,seed:123456789});
  const find=async()=>{
    const {windows}=await state();
    const plot=windows.find(w=>w.role==='localScatter'&&w.ready);
    return plot&&windows.some(w=>w.role==='significance'&&w.ready&&w.sourceId===plot.sourceId)&&plot;
  };
  const plot=await wait(find),id=plot.id;
  if(plot.sourceId!==view.id||plot.plotKind!=='moran'||plot.options.axisDigits!==2||
     +plot.summary.i.toFixed(3)!==.374||plot.fields.join()!=='TOT_POP')throw Error(JSON.stringify(plot));
  const {rows}=await call('geoda_moran_results',{epoch,id});
  const {report}=await call('geoda_moran_results',{epoch,id,analytical:true});
  const local=await call('geoda_lisa_map',{epoch,id:view.id,map:'cluster',output:'rows'});
  const ratio=local.rows[0].local/(rows[0].z*rows[0].lag);
  if(rows.length!==77||report.n!==77||Math.abs(report.i-plot.summary.i)>1e-11||
     !(Math.abs(ratio-1)<.02)||rows.some((r,i)=>r.key!==local.rows[i].key||Math.abs(r.z*r.lag*ratio-local.rows[i].local)>1e-9))
    throw Error(JSON.stringify([ratio,report.i,rows[0],local.rows[0]]));
  const png=await call('geoda_plot_image',{epoch,id});
  if(!png.base64.startsWith('iVBOR')||png.height<150)throw Error('Scatter PNG');
  if(capture)await capture('linked','.mor-root');
  const names=await drive('study',async()=>{
    const q=s=>document.querySelector('.mor-root '+s);
    const wait=async f=>{for(let i=0;i<250;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
    await wait(()=>q('[data-moran-bound]'));
    if(+q('[data-moran-bound]').dataset.moranBound!==3.5)throw Error('Range');
    q('canvas').dispatchEvent(new MouseEvent('contextmenu',{button:2,bubbles:true,cancelable:true}));
    await wait(()=>q('#moran23-save'));
    q('#moran23-save').click();await wait(()=>q('#moran23-apply'));
    const names=Array.from(document.querySelectorAll('.mor-root [data-moran-output] input[type=text]'),x=>x.value);
    if(names.join()!=='MORAN_STD,MORAN_LAG'||q('[data-moran-output] input[type=checkbox]:not(:checked)'))throw Error(names);
    q('#moran23-done').click();await wait(()=>!q('#moran23-done'));
    q('[data-moran-quad="1"]').click();
    return names;
  },'localUniPlot371');
  await wait(async()=> (await state()).selectedCount===plot.summary.quadrants[0]);
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  const restored=await wait(find);
  epoch=(await state()).epoch;
  if(restored.id===id||restored.summary.i!==plot.summary.i||restored.options.weights!==recipe.weights)throw Error('Child restore');
  const solo=(await call('geoda_view_open',{epoch,...recipe,cluster:false,significance:false})).view;
  if(solo.kind!=='moran'||solo.summary.i!==plot.summary.i)throw Error('Standalone');
  const out=await call('geoda_moran_results',{epoch,id:restored.id,fields:names});
  if(out.rows!==77)throw Error('Save');
  return {i:report.i,ratio,fields:names,n:out.rows,solo:solo.kind};
}
module.exports={localUniPlot};
