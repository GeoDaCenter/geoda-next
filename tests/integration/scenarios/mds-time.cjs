async function mdsTime({menu,call,toolbar,drive,capture,save,reopen}){
  const wait=async f=>{
    for(let i=0;i<400;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const current=async()=> (await state()).windows.find(w=>w.kind==='mds'&&w.ready);
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  const fields=['p_PJOB00','p_PJOB10','p_PJOB20'];
  await call('geoda_time_group',{epoch,name:'Jobs',fields,labels:['2000','2010','2020']});
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const {view:{id}}=await call('geoda_view_open',{epoch,kind:'mds',fields,power:true,standardization:'z',inspectFit:true});
  const {summary:before}=await wait(current);
  const rows=async()=> (await call('geoda_analysis_rows',{epoch,id,limit:3})).rows;
  const sample=await rows();
  await call('geoda_selection',{epoch,revision:(await state()).revision,mode:'replace',keys:sample.map(r=>r.key)});
  const labels=await drive('study',async()=>{
    const q=s=>document.querySelector('.atool '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+document.querySelector('.atool')?.innerText.slice(-300));
    };
    await wait(()=>q('[data-embedding-status="3"]')&&q('[data-pair66]'));
    const ticks=()=>Array.from(document.querySelectorAll('.atool [data-embedding-tick]'),el=>el.textContent).join();
    const initial=ticks();
    const edit=async key=>{
      q('[data-embedding-plot]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,button:2}));
      await wait(()=>q('.lisa-actions:not([hidden])'));
      q('[data-submenu=View]').click();
      await wait(()=>q('[data-back]'));
      q('[data-embedding-precision='+key+']').click();
      await wait(()=>q('dialog.plot-settings[open]'));
    };
    await edit('axisDigits');
    q('[name=digits]').value='6';
    q('dialog.plot-settings button[type=button]').click();
    await wait(()=>!q('dialog.plot-settings'));
    await edit('displayDigits');
    if(q('[name=digits]').value!=='3'||q('[name=fixedPoint]').checked)throw Error('Defaults');
    q('[name=digits]').value='5';
    q('[name=fixedPoint]').click();
    q('dialog.plot-settings button[type=submit]').click();
    await wait(()=>!q('dialog.plot-settings'));
    const label=q('[data-fit-stats]').textContent;
    if(ticks()!==initial||!label.includes('Jobs (2000), Jobs (2010), Jobs (2020)')||!q('[data-embedding-status="3"]'))throw Error(label+' '+initial);
    return {label,initial,fit:q('.fit66 summary').textContent};
  },'mdsTime413');
  if(capture)await capture('fit','[data-fit-stats]');
  const updated=await wait(async()=>{const w=await current();return w?.options.displayFixed&&w});
  const {stress,rank,plotAxes}=updated.summary;
  if(!labels.label.includes(stress.toFixed(5))||!labels.label.includes(rank.toFixed(5))||
    plotAxes.flatMap(a=>a.labels).join()!==labels.initial||Math.abs(stress-.18487)>.00001||Math.abs(rank-.92513)>.00001||
    JSON.stringify(before.plotAxes)!==JSON.stringify(plotAxes))throw Error(JSON.stringify({labels,stress,rank}));
  await call('geoda_view_update',{epoch,id,axisDigits:3,axisFixed:true});
  const fixed=await wait(async()=>{const w=await current();return w?.options.axisFixed&&w});
  if(!fixed.summary.plotAxes.every(a=>a.labels.every(v=>/\.\d{3}$/.test(v)))||
    JSON.stringify(await rows())!==JSON.stringify(sample))throw Error('Axis update changed outputs');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  epoch=(await state()).epoch;
  const restored=await wait(current);
  if(!restored.options.inspectFit||!restored.options.displayFixed||restored.options.displayDigits!==5||
     JSON.stringify(restored.summary.plotAxes)!==JSON.stringify(fixed.summary.plotAxes))throw Error('Project restore');
  return {stress,rank,...labels,restored:restored.summary.plotAxes.map(a=>a.labels)};
}
module.exports={mdsTime};
