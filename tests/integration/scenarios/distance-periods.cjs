async function distancePeriods({menu,toolbar,call,drive,capture}){
  const wait=async f=>{
    for(let i=0;i<500;i++){const value=await f();if(value)return value;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  await call('geoda_time_group',{epoch,name:'p_PHA',fields:['','p_PHA00','p_PHA10','p_PHA20'],labels:['1990','2000','2010','2020']});
  const state=()=>call('geoda_workspace_state',{});
  const open=async kind=>{
    if(menu)return menu('Space',kind);
    await toolbar(()=>document.querySelector('[data-tool=pair-menu]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command='+kind+']')));
    await toolbar(()=>document.querySelector('[data-command='+kind+']').click());
  };
  const fitted=kind=>wait(async()=> (await state()).windows.find(w=>w.kind===kind&&w.ready));
  await open('spatialCorrelogram');
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=spatialCorrelogram] '+s);
    const wait=async f=>{
      for(let i=0;i<420;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('[role=alert]')?.textContent);
    };
    const set=(el,v)=>{el.value=v;el.dispatchEvent(new Event('change',{bubbles:true}))};
    await wait(()=>q('[data-pair-period]'));
    const time=q('[data-pair-period]'),list=q('[aria-label=Variables]');
    set(list,'p_PHA00');
    await wait(()=>time.options[0].disabled&&time.value==='1');
    set(time,'2');
    await wait(()=>list.selectedOptions[0]?.textContent==='p_PHA (2010)');
    if(Array.from(list.options).filter(o=>o.textContent.startsWith('p_PHA (')).length!==1)throw Error('Group duplicated');
    q('.pair-launch button').click();
    await wait(()=>q('[data-pairs]'));
  },'distancePeriods425');
  const corr=await fitted('spatialCorrelogram');
  if(corr.summary.inputLabels.join()!=='p_PHA (2010)'||corr.summary.count!==162165||corr.summary.bins.length!==10)
    throw Error('Unexpected correlogram '+corr.summary.count);
  await call('geoda_view_close',{epoch,id:corr.id});
  await open('distanceScatter');
  const cutoff=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=distanceScatter] '+s);
    const wait=async f=>{
      for(let i=0;i<850;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('[role=alert]')?.textContent+' '+q('[data-pairs]')?.dataset.pairs);
    };
    await wait(()=>q('[data-max-distance]')?.value==='500');
    q('[data-clear-variables]').click();
    await wait(()=>!q('[data-candidate]:checked'));
    for(const y of ['10','20']){
      const el=q('[data-candidate][value="p_PHA'+y+'"]');
      if(el.getAttribute('aria-label')!=='p_PHA (20'+y+')')throw Error('Label');
      el.click();await wait(()=>el.checked);
    }
    const cutoff=Number(q('[aria-label="Distance cutoff"]').value);
    q('.pair-launch button').click();
    await wait(()=>q('[data-pairs]'));
    return cutoff;
  },'distancePeriods425');
  const scatter=await fitted('distanceScatter');
  if(Math.abs(cutoff-2.22995)>5e-6||scatter.summary.count!==148104||scatter.summary.inputLabels.join()!=='p_PHA (2010),p_PHA (2020)')
    throw Error('Classic Oaxaca mismatch '+JSON.stringify([cutoff,scatter.summary.count,scatter.summary.inputLabels]));
  if(capture)await capture('years','[data-pairs]');
  const result=await call('geoda_time_seek',{epoch,index:3});
  if(result.windows.find(w=>w.id===scatter.id)?.fields.join()!=='p_PHA10,p_PHA20')throw Error('Fixed periods');
  const {rows}=await call('geoda_pair_rows',{epoch,id:scatter.id,offset:148103,limit:2});
  if(rows.length!==1||rows[0].geographicDistance>=cutoff||!Number.isFinite(rows[0].variableDistance))throw Error('Last pair');
  return {cutoff,all:corr.summary.count,observed:scatter.summary.count,last:rows[0].geographicDistance};
}
module.exports={distancePeriods};
