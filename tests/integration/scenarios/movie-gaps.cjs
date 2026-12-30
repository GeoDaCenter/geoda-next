async function movieGaps({call,toolbar,drive,capture,menu,save,reopen}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Carjackings');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<460;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  // Synthetic periods exercise UI plumbing only.
  await call('geoda_time_group',{epoch,name:'Series403',labels:['A','B','C','D'],fields:['','District','','Ward']});
  const {view}=await call('geoda_view_open',{epoch,kind:'movie',fields:['Beat'],frame:1300,revision:(await state()).revision});
  if(view.summary.count!==1412||view.options.frame!==1300)throw Error('Frame cap');
  const label=await drive('study',async()=>{
    const q=s=>document.querySelector('.animation '+s);
    const wait=async f=>{
      for(let i=0;i<350;i++){if(f())return;await new Promise(r=>setTimeout(r,25))}
      throw Error(String(f)+' '+q('output')?.outerHTML);
    };
    const pick=(el,value)=>{el.value=value;el.dispatchEvent(new Event('change',{bubbles:true}))};
    await wait(()=>q('output[data-frame="1300"][data-linked=true]'));
    const field=q('[data-stat-field]'),time=q('#movie-period');
    const options=[...field.options].filter(o=>o.textContent.startsWith('Series403'));
    if(options.length!==1||options[0].value!=='District'||!options[0].textContent.includes('(B)'))throw Error('Missing series');
    pick(field,'District');
    await wait(()=>time.value==='1'&&q('output[data-frame="1300"][data-linked=true]'));
    if([...time.options].map(o=>Number(o.disabled)).join()!=='1,0,1,0')throw Error('Period availability');
    const title=time.options[2].textContent;
    pick(time,'2');
    await new Promise(requestAnimationFrame);
    if(field.value!=='District'||time.value!=='1')throw Error('Placeholder selected');
    pick(time,'3');
    await wait(()=>field.value==='Ward'&&q('output[data-frame="1300"][data-linked=true]'));
    return title;
  },'movieGaps403');
  if(!label.includes(menu?'占位符':'placeholder'))throw Error(label);
  const movie=async()=>(await state()).windows.find(v=>v.kind==='movie'&&v.ready);
  const live=await wait(async()=>{const w=await movie();return w?.summary.period===3&&w.summary.linked&&w});
  if(live.summary.availablePeriods.join()!=='1,3'||(await state()).time.index!==0)throw Error('Time state');
  const edit=opts=>call('geoda_view_update',{epoch,id:view.id,...opts});
  if(await edit({moviePeriod:2}).then(()=>true,()=>false))throw Error('Missing period accepted');
  if((await movie()).version!==live.version)throw Error('Invalid edit changed window');
  const {view:last}=await edit({moviePeriod:1,frame:1412,revision:(await state()).revision});
  if(last.summary.selectedCount!==1412||last.fields[0]!=='District'||last.summary.periodLabel!=='B')throw Error('Last rank');
  if(capture)await capture('movie','[data-study=movie] #movie-period');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  const restored=await wait(movie);
  if(restored.summary.playing||restored.options.frame!==1412||restored.summary.key!==last.summary.key||
    restored.summary.period!==1||restored.summary.availablePeriods.join()!=='1,3'||(await state()).selectedCount!==1412)throw Error('Restore');
  return {label,periods:restored.summary.availablePeriods,rank:restored.options.frame};
}
module.exports={movieGaps};
