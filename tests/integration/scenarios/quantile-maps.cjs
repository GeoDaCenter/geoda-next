async function quantileMaps({menu,toolbar,call,drive,capture,save,reopen}){
  const wait=async(f,label)=>{
    for(let i=0;i<410;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('quantileMaps: '+(label||f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoSDOH');
  const kind='quantileMulti';
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Space','quantileMulti');
  }else{
    await toolbar(()=>document.querySelector('[data-tool=lisa-menu]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=quantileMulti]')));
    await toolbar(()=>document.querySelector('[data-command=quantileMulti]').click());
  }
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=quantileMulti] '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('[role=alert]')?.textContent);
    };
    async function set(s,v){
      const el=q(s);Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
      await wait(()=>q(s).value===v);
    }

    await wait(()=>q('#lisa29-field'));
    if(q('#lisa29-at').value!=='1'||q('#lisa29-k').value!=='5'||q('#lisa29-field').value!=='QT1'||!q('#lisa29-write').checked)throw Error('Quantile defaults');
    await set('#lisa29-source','ChldPvt14');
    q('#lisa29-separate').click();
    q('#lisa29-add').click();
    await wait(()=>q('#lisa29-field').value==='QT2'&&q('#lisa29-add').disabled);
    await set('#lisa29-at','5');
    q('#lisa29-add').click();
    await wait(()=>q('#lisa29-target tbody').rows.length===2&&!q('#lisa26-run').disabled);
    q('#lisa29-remove').click();
    await wait(()=>q('#lisa29-target tbody').rows.length===1&&q('#lisa26-run').disabled);
    q('#lisa29-add').click();
    await wait(()=>!q('#lisa26-run').disabled);
    q('#lisa26-run').click();
  },'quantileMaps198');
  const find=async k=>(await state()).windows.find(w=>w.kind===k&&w.ready);
  await wait(async()=>{
    try{return epoch!==(await state()).epoch&&await find(kind)}
    catch(e){if(!/Workspace is busy|StaleEpoch/.test(e.message))throw e}
  },'write and restore');
  const a=await find(kind),next=a.id.split('/')[0];
  const read=async(epoch,fields)=>{
    const rows=[];
    for(let offset=0;offset<791;offset+=100)rows.push(...(await call('geoda_table_read',{epoch,fields,offset,limit:100})).rows);
    return {rows};
  };
  const check=async epoch=>{
    const result=await read(epoch,['QT1','QT2']);
    const pairs=result.rows.map(x=>x.values);
    if(pairs.length!==791||pairs.some(([l,h])=>l+h>1)||[0,1].some(i=>pairs.filter(p=>p[i]===1).length!==158))throw Error('Indicator values');
  };
  await check(next);
  if(capture)await capture('low-high','[data-study=quantileMulti] .lm-canvas svg');
  const fields=['ChldPvt14','ChldPvt14'],bins=(...a)=>a.map(at=>({k:5,at}));
  const open=async(kind,fields,quantiles,noColocation)=>(await call('geoda_view_open',{epoch:next,kind,fields,quantiles,
    permutations:99999,...(noColocation?{noColocation}:{})})).view;
  for(const args of [[kind,fields,bins(1,1)],[kind,fields,bins(1)],[kind,fields,bins(1,6)],
    [kind,fields,bins(1,5).map((x,i)=>({...x,field:i?'Q':'q'}))],['quantileLocal',[fields[0]],[{k:5,at:1,o:1}]]]){
    let rejected=false;
    try{await open(...args)}catch{rejected=true}
    if(!rejected)throw Error('Invalid bins');
  }
  const book=(w,expected)=>{
    if(w.summary.cuts.join()!==expected)throw Error(w.kind+' '+w.summary.cuts);
    return w.summary.significant;
  };
  const update=async quantiles=>(await call('geoda_view_update',{epoch:next,id:a.id,permutations:99999,quantiles})).view;
  const forward=book(await update(bins(1,5)),'790,1,0,0,0,0');
  const reverse=book(await update(bins(5,1)),'791,0,0,0,0,0');
  const top=book(await open('quantileLocal',[fields[0]],bins(5)),'713,13,31,18,13,3');
  const mixed=book(await open(kind,[fields[0],'EP_CROWD','EP_UNINSUR'],bins(5,5,5)),'783,2,3,3,0,0');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));

  await wait(async()=>(await state()).windows.filter(w=>w.kind.startsWith('quantile')&&w.ready).length===3,'restore');
  const restored=await find('quantileLocal'),id=restored.id,version=id.split('/')[0];
  await check(version);
  if(restored.options.quantiles[0].at!==5||restored.summary.significant!==78)throw Error('Restore');
  const saved=await call('geoda_lisa_save',{epoch:version,id,indexField:'JC',neighborField:'NN',significanceField:'PP_VAL',indicatorFields:['ChildPvt5']});
  const result=await read(saved.epoch,['ChildPvt5','QT2']);
  if(result.rows.some(({values:[x,y]})=>x!==y))throw Error('Saved indicator');
  return {forward,reverse,top,mixed,restored:3,rows:saved.rows};
}
module.exports={quantileMaps};
