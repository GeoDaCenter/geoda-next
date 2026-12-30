async function temporalPlots({call,toolbar,drive,menu,capture,save,reopen}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const wait=async f=>{
    for(let i=0;i<450;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const group='Jobs405',labels=['1990','2000','2010','2020'];
  await call('geoda_time_group',{epoch,name:group,labels,fields:['','p_PJOB00','','p_PJOB20']});
  const seek=index=>call('geoda_time_seek',{epoch,index});
  const ready=async(kind,i,gap)=>wait(async()=>{
    const w=(await state()).windows.find(v=>v.kind===kind);
    return w?.ready&&w.summary?.period===i&&w.summary.missingPeriod===gap&&w;
  });
  const hist='HISTOGRAM';
  const {view:h}=await call('geoda_view_open',{epoch,kind:hist,fields:['p_PJOB00'],sync:true});
  if(h.summary.missingPeriod!==0||h.summary.availablePeriods.join()!=='1,3')throw Error('Missing baseline');
  await drive('study',async()=>{
    const q=s=>document.querySelector('.d19[data-explore=HISTOGRAM] '+s);
    const wait=async f=>{for(let i=0;i<250;i++){if(f())return;await new Promise(r=>setTimeout(r,24))}throw Error(String(f))};
    await wait(()=>q('[data-gap="0"]')&&q('canvas'));
    q('canvas').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,button:2,cancelable:true}));
    await wait(()=>q('[data-submenu="Time Variable Options"]'));
    q('[data-submenu="Time Variable Options"]').click();
    await wait(()=>q('[data-back]'));
    const picker=q('[aria-label="Time period"]');
    if(picker.value!=='1'||!picker.options[2].disabled)throw Error('Histogram periods');
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
  },'temporalPlots405');
  await seek(3);await ready(hist,3);
  await toolbar(()=>document.querySelector('[data-tool=box]').click());
  const medians=await drive('study',async()=>{
    const q=s=>document.querySelector('.d19[data-explore=box] '+s);
    const wait=async f=>{for(let i=0;i<350;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f)+' '+q('form')?.innerText)};
    await wait(()=>q('select[name=setting]'));
    const x=q('select[name=setting]'),y=q('select[name=startPeriod]');
    x.value='Jobs405';x.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>y.value==='3'&&!y.disabled);
    if([...y.options].map(o=>Number(o.disabled)).join()!=='1,0,1,0')throw Error('Picker');
    q('button[type=submit]').click();
    await wait(()=>q('[data-time-stat=median]'));
    return [...q('[data-time-stat=median]').querySelectorAll('td')].map(el=>Number(el.textContent));
  },'temporalBoxes405');
  const box=await ready('box',3);
  if(medians.join()!=='43.1461,46.8921'||!box.options.sync||box.summary.periods.map(p=>p.index).join()!=='1,3')throw Error('Medians '+medians);
  const last=await ready(hist,3);
  if(last.summary.bins.reduce((n,b)=>n+b.count,0)!==570)throw Error('Counts');
  await seek(2);
  const retained=await ready(hist,3,2);
  await ready('box',3,2);
  if(JSON.stringify(retained.summary.bins)!==JSON.stringify(last.summary.bins))throw Error('Changed bins during gap');
  if(capture)await capture('held','.d19[data-explore=box] [data-gap="2"]');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  await ready(hist,3,2);const restored=await ready('box',3,2);
  const fresh=(await state()).epoch;
  await call('geoda_time_seek',{epoch:fresh,index:1});
  await ready(hist,1);await ready('box',1);
  const {view:one}=await call('geoda_view_update',{epoch:fresh,id:restored.id,count:1,fixed:false});
  if(one.summary.periods.length!==1||one.summary.periods[0].field!=='p_PJOB00')throw Error('Single period');
  return {medians,shown:retained.fields[0],missing:retained.summary.missingPeriod};
}
module.exports={temporalPlots};
