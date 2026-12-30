async function rateBreaks({call,toolbar,drive,menu,capture,save,reopen}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const wait=async f=>{
    for(let i=0;i<480;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,24))}
    throw Error(String(f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const fields=['UND5','TOT_POP'];
  const {view}=await call('geoda_view_open',{epoch,kind:'rate',fields});
  if(view.options.scale!==1||view.options.classes!==4||view.options.classification!=='geoquantile')
    throw Error(JSON.stringify(view.options));
  const rows=async()=> (await call('geoda_analysis_rows',{epoch,id:view.id,limit:77})).rows;
  const first=await rows();
  const act=step=>drive('study',async step=>{
    const root=document.querySelector('[data-study=rate]'),q=s=>root.querySelector(s);
    const wait=async f=>{
      for(let i=0;i<340;i++){if(f())return;await new Promise(r=>setTimeout(r,26))}
      throw Error(String(f)+' '+root.innerText.slice(-320));
    };
    if(step.endsWith(':settings')){
      const theme=q('[data-rate-theme]');
      if(Array.from(theme.options,o=>o.value).slice(0,7).join()!=='geoquantile,percentile,box15,box30,stddev,geojenks,geoequal')
        throw Error('Map Themes order');
      theme.value='geojenks';theme.dispatchEvent(new Event('change',{bubbles:true}));
      await wait(()=>q('[data-rate-solver]')?.value==='classic');
      if(q('[data-setting=classes]').value!=='4')throw Error('Class count');
      return q('.rate-head h2').textContent;
    }
    q('button[type=submit]').click();
    await wait(()=>q('[data-rate-map]'));
    q('[data-rate-map]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await wait(()=>q('[data-rate-context]'));
    q('[data-rate-context]').click();
    await wait(()=>q('.rate-save[open]'));
    const field=q('[data-rate-field]').value;
    if(field!=='R_RAW_RT')throw Error(field);
    const label=q('#rate-dialog-title').textContent;
    q('.rate-save').close();
    return label;
  },'rateBreaks352:'+step);
  const heading=await act('settings');
  if(capture)await capture('rates352','[data-rate-solver]');
  const dialog=await act('run');
  const check=w=>{
    const counts=w.summary.legend.map(v=>v.count);
    if(counts.join()!=='8,28,40,1'||w.summary.naturalSeed!==123456789||w.options.naturalBreaks!=='classic'||
       w.summary.legend[0].color!=='#ffffd4')throw Error(JSON.stringify([w.options,counts,w.summary.naturalSeed]));
    return counts;
  };
  const classic=await wait(async()=>(await state()).windows.find(w=>w.ready&&w.options?.classification==='geojenks'));
  const counts=check(classic);
  const exact=(await call('geoda_view_update',{epoch,id:view.id,naturalBreaks:'exact'})).view;
  if(exact.options.naturalBreaks!=='exact'||exact.summary.naturalSeed!=null)throw Error('Exact mode');
  const values=await rows();
  if(first.length!==77||first.some((r,i)=>r.value!==values[i].value))throw Error('Changed rates');
  const second=await call('geoda_view_open',{epoch,kind:'rate',fields,classification:'geojenks'});
  check(second.view);
  await save(wait);
  await toolbar(()=>{
    document.querySelector('[data-tool=CLOSE]').click();
    document.querySelector('.close-workspace [value=close]').click();
  });
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  const maps=await wait(async()=>{
    const s=await state(),list=s.windows.filter(w=>w.kind==='rate'&&w.ready);
    return s.epoch!==epoch&&list.length===2&&list;
  });
  check(maps.find(w=>w.options.naturalBreaks==='classic'));
  if(!maps.some(w=>w.options.naturalBreaks==='exact'))throw Error('Lost exact');
  return {heading,dialog,counts,breaks:classic.summary.breaks,exact:exact.summary.legend.map(v=>v.count),values:values.length};
}
module.exports={rateBreaks};
