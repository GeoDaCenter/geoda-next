async function player({menu,toolbar,call,drive,capture,save,reopen}){
  const wait=async(f,label)=>{
    for(let i=0;i<410;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('player: '+(label||f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  const kind='timePlayer';
  const labels=['2000','2010','2020'];
  for(const name of ['p_P614NS','p_PJOB','p_PHA','p_CAR'])
    await call('geoda_time_group',{epoch,name,fields:labels.map(v=>name+v.slice(-2)),labels});
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=time]:enabled')));
  await toolbar(()=>document.querySelector('[data-tool=time]').click());
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=timePlayer] '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('[role=alert]')?.textContent);
    };
    await wait(()=>q('#time-current:enabled'));
    const playback=q('.t20-playback');
    if(playback.dataset.delay!=='1432'||!q('#time-loop').checked||q('#time-reverse').checked)throw Error('Default speed');
    const frame=async(i,playing=false)=>wait(()=>q('#time-current:enabled')?.value===String(i)&&playback.dataset.playing===String(playing));
    const slide=(s,v)=>{
      const el=q(s);Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,String(v));
      el.dispatchEvent(new Event('input',{bubbles:true}));
    };
    q('#time-prev').click();await frame(2);
    q('#time-loop').click();
    q('#time-next').click();await frame(0);
    q('#time-reverse').click();
    slide('.t20-speed',100);await wait(()=>playback.dataset.delay==='200');
    q('#time-play').click();await frame(2,true);await frame(1,true);await frame(0);
    q('#time-loop').click();q('#time-reverse').click();
    q('#time-play').click();await frame(1,true);await frame(2,true);await frame(0,true);
    slide('#time-track',2);await frame(2);
    q('#time-play').click();await frame(0,true);q('#time-play').click();await frame(0);
  },'player200');
  if(capture)await capture('time-player','[data-study=timePlayer] #time-current');
  const {view}=await call('geoda_view_open',{epoch,kind:'SCATTER',fields:['p_PJOB00','p_PJOB10'],syncX:true,syncY:false,timeScale:true});
  const {revision}=await state();
  await call('geoda_selection',{epoch,revision,keys:['20001','20002'],mode:'replace'});
  const step=opts=>call('geoda_time_step',{epoch,speed:100,...opts});
  const a=await step({reverse:true,loop:false,frames:6}),b=await step({frames:5});
  if(a.visited.join()!=='2,1,0'||b.visited.join()!=='1,2,0,1,2'||b.delay!==200)throw Error('Playback');
  const s=await state(),plot=s.windows.find(w=>w.id===view.id);
  if(plot.fields.join()!=='p_PJOB20,p_PJOB10'||!plot.options.timeScale||s.selectedCount!==2||s.time.index!==2)throw Error('Time sync '+JSON.stringify([plot.fields,s.time,s.selectedCount]));
  let rejected=false;
  try{await step({frames:20,speed:0})}catch{rejected=true}
  if(!rejected)throw Error('Play duration');
  return {reverse:a.visited,loop:b.visited,lagged:plot.fields,selected:s.selectedCount};
}
module.exports={player};
