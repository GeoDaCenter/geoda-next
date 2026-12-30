async function movieTime({menu,toolbar,call,drive,capture,save,reopen}){
  const wait=async f=>{
    for(let i=0;i<400;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error('movieTime: '+f);
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  const labels=['2000','2010','2020'];
  for(const name of ['p_P614NS','p_PJOB','p_PHA','p_CAR'])
    await call('geoda_time_group',{epoch,name,fields:labels.map(v=>name+v.slice(-2)),labels});
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=movie]:enabled')));
  await toolbar(()=>document.querySelector('[data-tool=movie]').click());
  const sample=await drive('study',async()=>{
    const q=s=>document.querySelector('.animation '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,15))}
      throw Error(String(f)+' '+q('output')?.outerHTML);
    };
    const pick=(el,value)=>{el.value=value;el.dispatchEvent(new Event('change',{bubbles:true}))};
    const slide=(s,value)=>{
      const el=q(s);Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,String(value));
      el.dispatchEvent(new Event('input',{bubbles:true}));
    };
    await wait(()=>q('#movie-speed'));
    const time=q('#movie-period'),speed=q('#movie-speed'),field=q('[data-stat-field]');
    if(!time?.disabled||speed.dataset.delay!=='468'||speed.value!=='33'||!field.querySelector('option[value=p_PJOB00]')||
      field.querySelector('option[value=p_PJOB10]'))throw Error('Default movie '+q('.animation-field').outerHTML);
    pick(field,'p_PJOB00');
    await wait(()=>!time.disabled&&q('#movie-next:enabled'));
    q('#movie-next').click();
    const check=async(rank,id,value)=>{
      await wait(()=>q('output[data-linked=true][data-frame="'+rank+'"][data-record="'+id+'"]'));
      if(Math.abs(+q('output').dataset.value-value)>.00051)throw Error('Value '+q('output').dataset.value);
    };
    await check(1,535,7.273);
    pick(time,'1');await check(1,448,5.995);
    pick(time,'2');await check(1,1,13.127);
    q('#movie-play').click();await check(2,453,14.815);
    const start=performance.now();
    await wait(()=>q('output[data-linked=true][data-frame="3"]'));
    const elapsed=performance.now()-start;
    q('#movie-play').click();
    if(elapsed<390||elapsed>1800)throw Error('Timing '+elapsed);
    slide('#movie-speed',89);await wait(()=>speed.dataset.delay==='59');
    slide('#movie-frame',50);await wait(()=>q('output[data-linked=true][data-frame="50"]'));
    pick(field,'ppov_10');await check(50,69,58);
    if(!time.disabled||time.value!=='2')throw Error('Static time');
    return {elapsed,label:speed.parentElement.textContent};
  },'movieTime236');
  if(!sample.label.includes(menu?'速度':'Speed'))throw Error('Locale '+sample.label);
  const s=await wait(async()=>{const s=await state();return s.windows.some(v=>v.kind==='movie'&&v.summary?.observation===69)&&s});
  const w=s.windows.find(v=>v.kind==='movie');
  if(s.time.index!==0||w.summary.delayMs!==59||w.options.movieSpeed!==89)throw Error(JSON.stringify(w));
  const update=async opts=>(await call('geoda_view_update',{epoch,id:w.id,...opts})).view;
  for(const opts of [{moviePeriod:1},{speed:5,movieSpeed:33}]){
    let rejected=false;try{await update(opts)}catch{rejected=true}if(!rejected)throw Error('Invalid movie accepted');
  }
  const legacy=await update({fields:['p_PJOB00'],frame:1,moviePeriod:1,speed:5,revision:s.revision});
  if(legacy.summary.observation!==448||legacy.summary.delayMs!==200||legacy.options.speed!==5)throw Error(JSON.stringify(legacy));
  const v=await update({moviePeriod:2,movieSpeed:0,frame:1,revision:(await state()).revision});
  if(v.summary.delayMs!==1000||v.summary.observation!==1||v.summary.periodLabel!=='2020'||Math.abs(v.summary.maximum-73.534)>.00051)throw Error(JSON.stringify(v));
  if(capture)await capture('movie-time','[data-study=movie] #movie-period');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));

  const after=await wait(async()=>(await state()).windows.find(v=>v.kind==='movie'&&v.ready));
  if(after.summary.playing||after.fields[0]!=='p_PJOB20'||after.summary.period!==2||after.summary.delayMs!==1000||
      after.options.frame!==1||(await state()).selectedCount!==1)throw Error('Restore '+JSON.stringify(after));
  return {sample,restored:after.summary};
}
module.exports={movieTime};
