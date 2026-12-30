async function movieControl({call,toolbar,drive,menu,save,reopen,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<400;i++){
      const v=await f();if(v)return v;
      await new Promise(r=>setTimeout(r,24));
    }
    throw Error(String(f));
  };
  const {view}=await call('geoda_view_open',{epoch,kind:'movie',fields:['UND5'],loop:false,
    movieSpeed:0,frame:77,revision:(await state()).revision});
  const id=view.id;
  if(view.summary.observation!==20||view.summary.value!==6723)throw Error('Maximum');
  const ui=await drive('study',async()=>{
    const q=s=>document.querySelector('.animation '+s);
    const wait=async f=>{
      for(let i=0;i<240;i++){if(f())return;await new Promise(r=>setTimeout(r,16))}
      throw Error(String(f)+' '+q('output')?.outerHTML);
    };
    q('#movie-play').click();
    await wait(()=>q('output[data-linked=true][data-frame="0"]'));
    const pause=q('#movie-play').textContent;
    await wait(()=>q('output[data-linked=true][data-frame="1"][data-record="43"]'));
    q('#movie-play').click();
    await wait(()=>q('#movie-play[aria-pressed=false]'));
    return pause;
  },'movieControl357');
  const update=async patch=>(await call('geoda_view_update',{epoch,id,...patch})).view;
  const action=async movieAction=>update({movieAction,...(movieAction==='pause'?{}:{revision:(await state()).revision})});
  await wait(async()=>(await state()).windows.some(v=>v.id===id&&!v.summary?.playing&&v.options?.frame===1));
  const reversed=await update({reverse:true});
  if(reversed.options.frame!==1||reversed.summary.value!==35)throw Error('Reverse moved the cursor');
  const blank=await action('play');
  if(!blank.summary.playing||blank.options.frame!==0||blank.summary.selectedCount)throw Error('Reverse boundary '+JSON.stringify(blank));
  await wait(async()=> (await state()).windows.some(v=>v.id===id&&v.options?.frame===77&&v.summary?.playing));
  const paused=await action('pause');
  if(paused.summary.playing||paused.options.frame!==77||paused.summary.selectedCount!==77)throw Error('Pause');
  const reset=await action('reset'),back=await action('stepBack'),forward=await action('stepForward');
  if(reset.options.frame!==0||back.options.frame!==77||forward.options.frame!==0||forward.summary.selectedCount)throw Error('Step direction');
  const playing=await action('play');
  if(playing.options.frame!==77||!playing.summary.playing)throw Error('Play');
  if(capture)await capture('reverse','.animation #movie-play[aria-pressed=true]');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  const restored=await wait(async()=>(await state()).windows.find(w=>w.ready&&w.kind==='movie'));
  if(restored.summary.playing||!restored.options.reverse||restored.options.loop||restored.options.movieAction)
    throw Error('Persisted transport action');
  return {ui,blank:blank.options.frame,paused:paused.summary.value,back:back.options.frame,restored:restored.options.frame};
}
module.exports={movieControl};
