async function linkedDiff({call,toolbar,menu,drive,capture}){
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
  await call('geoda_time_group',{epoch,name:'p_PHA',fields:['p_PHA00','p_PHA10','p_PHA20'],labels});
  const seek=index=>call('geoda_time_seek',{epoch,index});
  await seek(1);
  const fields=['p_PHA20','p_PHA10'];
  const {view}=await call('geoda_view_open',{epoch,kind:'diffLocal',fields,cluster:true,significance:true,scatter:true});
  const find=async()=>(await state()).windows.find(w=>w.sourceId===view.id&&w.role==='localScatter'&&w.ready);
  const plot=await wait(find),id=plot.id;
  const sig=await wait(async()=>(await state()).windows.find(w=>w.sourceId===view.id&&w.role==='significance'&&w.ready));
  if(id===sig.id||plot.plotKind!=='moranDiff'||Math.abs(plot.summary.i-.27889133288190954)>1e-11||
     plot.options.axisDigits!==2||plot.summary.axes[0]!=='p_PHA (2020) − p_PHA (2010)')throw Error(JSON.stringify(plot));
  // A new source recipe can close and recreate both child windows.
  const check=async child=>{
    const {rows,total}=await call('geoda_moran_results',{epoch,id:child.id});
    const local=await call('geoda_lisa_map',{epoch,id:view.id,output:'rows',map:'cluster'});
    if(rows.length!==100||total!==570)throw Error('Row page');
    const factor=local.rows[0].local/(rows[0].z*rows[0].lag);
    if(Math.abs(factor-1)>.005||rows.some((r,i)=>r.key!==local.rows[i].key||!Number.isFinite(r.derived)||
      Math.abs(r.z*r.lag*factor-local.rows[i].local)>1e-9))throw Error(JSON.stringify([factor,rows[0],local.rows[0]]));
    return factor;
  };
  const queen=await check(plot);
  const png=await call('geoda_plot_image',{epoch,id});
  if(!png.base64.startsWith('iVBOR')||png.height<150)throw Error('PNG');
  if(capture)await capture('plot','.mor-root');
  const precision=await drive('study',async()=>{
    const q=s=>document.querySelector('.mor-root '+s);
    const wait=async f=>{for(let i=0;i<220;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f)+' '+q('[role=alert]')?.textContent)};
    const bound=+q('[data-moran-bound]').dataset.moranBound;
    q('canvas').dispatchEvent(new MouseEvent('contextmenu',{button:2,bubbles:true,cancelable:true}));
    await wait(()=>q('#moran23-random'));
    q('#moran23-random').click();await wait(()=>q('#moran23-permutations'));
    const count=q('#moran23-permutations');
    count.value='99';count.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>count.value==='99');q('#moran23-permute').click();
    await wait(()=>q('[data-moran-p]'));
    const p=+q('[data-moran-p]').dataset.moranP;
    if(p!==.01||Math.abs(bound-4.7)>1e-9)throw Error(JSON.stringify({p,bound}));
    q('#moran23-done').click();await wait(()=>!q('#moran23-done'));
    q('#moran23-options').click();await wait(()=>q('#moran23-save'));q('#moran23-save').click();
    await wait(()=>q('#moran23-apply'));
    const names=Array.from(document.querySelectorAll('.mor-root [data-moran-output] input[type=text]'),x=>x.value);
    if(names.join()!=='MORAN_STD,MORAN_LAG,DIFF_VAL'||q('[data-moran-output] input[type=checkbox]:not(:checked)'))throw Error(names);
    return {bound,p,names};
  },'linkedDiff308');
  if(capture)await capture('results','.mor-root');
  const randomized=await wait(async()=>{const w=await find();return w?.summary.random?.permutations===99&&w});
  if(randomized.summary.random.p!==.01||(await state()).windows.find(w=>w.id===view.id).options.permutations!==999)throw Error('Inference leaked');
  await call('geoda_view_update',{epoch,id:view.id,weights:'@knn',neighborCount:6,metric:'km',epsg:4326});
  const knn=await wait(async()=>{const w=await find();return w?.options.weights==='@knn'&&w});
  if(knn.summary.i===plot.summary.i||knn.summary.random)throw Error('Stale fit');
  const nearest=await check(knn);
  const out=await call('geoda_moran_results',{epoch,id:knn.id,fields:['DELTA308'],outputs:['derived']});
  if(out.rows!==570)throw Error('Save');
  return {queen,nearest,axes:plot.summary.axes,i:plot.summary.i,knn:knn.summary.i,png:[png.width,png.height],precision,rows:out.rows};
}
module.exports={linkedDiff};
