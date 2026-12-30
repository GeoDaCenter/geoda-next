async function timePair({call,toolbar,menu,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<390;i++){
      const v=await f();if(v)return v;
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error(String(f));
  };
  await call('geoda_time_group',{epoch,name:'p_PHA',fields:['p_PHA00','p_PHA10','p_PHA20'],labels:['2000','2010','2020']});
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const run=fn=>drive('study',fn,'timePair471');
  const toolbarClock=()=>toolbar(()=>document.querySelector('[data-tool=time]').click());
  const pair=async()=>{
    const windows=(await state()).windows.filter(w=>['timePlayer','timeEditor'].includes(w.kind));
    if(windows.length>2)throw Error('Duplicate clocks '+JSON.stringify(windows));
    if(windows.length===2&&windows[0].kind!==windows[1].kind)return windows;
  };
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=time]:enabled')));
  await toolbarClock();
  const initial=await wait(pair);
  const clock=initial.find(w=>w.kind==='timePlayer'),editor=initial.find(w=>w.kind==='timeEditor');
  const layout=await run(async()=>{
    const q=s=>document.querySelector('[data-study=timePlayer] '+s);
    const wait=async f=>{for(let i=0;i<240;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
    await wait(()=>q('#time-current:enabled'));
    const box=q('#time-current').closest('.floating');
    if(box){
      const other=document.querySelector('[data-study=timeEditor]').closest('.floating');
      const a=box.getBoundingClientRect(),b=other.getBoundingClientRect();
      if(a.height>240||a.width>550||innerHeight>695&&a.bottom>b.top)throw Error('Player layout '+JSON.stringify([a,b]));
    }
    const send=(key,mods)=>q('#time-play').dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,cancelable:true,key,...mods}));
    send('ArrowLeft',{metaKey:true});await wait(()=>q('#time-current:enabled')?.value==='2');
    send('ArrowRight',{ctrlKey:true});await wait(()=>q('#time-current:enabled')?.value==='0');
    q('#time-reverse').click();await wait(()=>q('#time-reverse').checked);
    if(box)box.querySelector('.handle button').click();
    return [innerWidth,innerHeight];
  });
  const reopened=await call('geoda_time_seek',{epoch,index:1,showPlayer:true});
  for(const item of initial)if(!reopened.windows.some(w=>w.id===item.id))throw Error('Not reused');
  await run(async()=>{
    for(let i=0;i<180;i++){
      const el=document.querySelector('#time-current');
      if(el?.offsetWidth&&el.value==='1'&&document.querySelector('#time-reverse').checked)return;
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error('Lost player state');
  });
  if(capture)await capture('player','#time-current');
  await call('geoda_view_close',{epoch,id:clock.id});
  await wait(async()=>!(await state()).windows.some(w=>w.id===clock.id));
  await run(()=>{
    const el=document.getElementById('time-group-name');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'Preview471');
    el.dispatchEvent(new Event('input',{bubbles:true}));
  });
  await toolbarClock();
  const again=await wait(pair);
  if(!again.some(w=>w.id===editor.id))throw Error('Replaced draft editor');
  const next=again.find(w=>w.kind==='timePlayer');
  await toolbarClock();
  await call('geoda_time_seek',{epoch,index:1,showPlayer:true});
  const both=await wait(pair);
  if(!both.some(w=>w.id===next.id))throw Error('Replaced player');
  await call('geoda_view_close',{epoch,id:next.id});
  await wait(async()=>!(await state()).windows.some(w=>w.id===next.id));
  const draft=await run(()=>document.getElementById('time-group-name').value);
  if(draft!=='Preview471')throw Error('Draft '+draft);
  return {layout,draft,period:(await state()).time.index};
}
module.exports={timePair};
