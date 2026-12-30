async function tsneInterrupt({menu,toolbar,call,drive,capture,save,reopen}){
  const wait=async(f,label)=>{
    for(let i=0;i<410;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('t-SNE: '+(label||f));
  };
  const state=()=>call('geoda_workspace_state',{});
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ItalyBanks');
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Clusters','tsne');
  }else{
    await toolbar(()=>document.querySelector('[data-tool=clusters]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=tsne]')));
    await toolbar(()=>document.querySelector('[data-command=tsne]').click());
  }
  const start=via=>drive('study',async via=>{
    const q=s=>document.querySelector('.atool '+s);
    const wait=async f=>{
      for(let i=0;i<600;i++){if(f())return;await new Promise(r=>setTimeout(r,12))}
      throw Error(String(f)+' '+q('article')?.innerText.slice(0,280));
    };
    const button=via.endsWith('button');
    if(button){
      await wait(()=>q('[data-study-example]'));
      q('[data-study-example]').click();
      await wait(()=>q('[data-variable="9"]'));
    }else{
      await wait(()=>q('[data-parameters]'));
      q('[data-parameters]').click();
    }
    await wait(()=>q('form button[type=submit]:enabled'));
    q('form button[type=submit]').click();
    await wait(()=>q('[data-sne-progress] [data-sne-stop]')&&q('[data-embedding-plot] circle'));
    if(!q('form button[type=submit]:disabled'))throw Error('Run enabled during optimization');
    const step=+q('[data-sne-progress]').dataset.sneProgress;
    if(button){
      const el=q('[data-sne-stop]');
      if(el.textContent!==(window.study?'停止':'Stop'))throw Error(el.textContent);
      el.click();
      await wait(()=>q('[data-sne-stopped]')&&q('[data-iteration]'));
      const done=+q('[data-sne-stopped]').dataset.sneStopped;
      if(done<step||done>=5000||q('[data-exact-iteration]').max!==String(done))throw Error('Playback range '+done);
      q('[data-mds-save]').click();
      await wait(()=>q('[data-score-dialog][open]'));
      if(!q('[data-score-dialog]').textContent.includes(String(done)))throw Error('Save step');
      q('[data-mds-close]').click();
      return done;
    }
    return step;
  },'tsneInterrupt263:'+via);
  const button=await start('button');
  const fitted=async()=>(await state()).windows.find(w=>w.kind==='tsne'&&w.ready);
  await wait(async()=>(await fitted())?.options.stopIteration===button,'button stop');
  const {id}=await fitted();
  const control=action=>call('geoda_tsne_control',{epoch,id,action});
  if((await control('status')).running)throw Error('Fit still running');
  const at=await start('tool');
  const progress=await control('status');
  const stop=await control('stop');
  if(!progress.running||progress.iteration<at||!stop.stopping)throw Error(JSON.stringify({at,progress,stop}));
  await wait(async()=>!!(await fitted()),'tool stop');
  const ready=await fitted();
  if(ready.summary.iterations!==stop.iteration||ready.options.stopIteration!==stop.iteration||
    ready.summary.captureIteration!==stop.iteration||ready.summary.frames.at(-1)!==stop.iteration)
    throw Error(JSON.stringify(ready.summary).slice(0,500));
  if(capture)await capture('tsne');
  const coords=async id=>(await call('geoda_analysis_rows',{epoch,id,limit:1})).rows[0].coordinates;
  const original=await coords(id);
  const mutate=patch=>call('geoda_view_update',{epoch,id,...patch});
  let rejected=false;
  try{await mutate({captureIteration:stop.iteration+1})}catch{rejected=true}
  if(!rejected)throw Error('Read past end');
  const {view}=await mutate({stopIteration:stop.iteration});
  if(view.summary.kl!==ready.summary.kl||String(original)!==String(await coords(id)))throw Error('Replay drift');
  if(!menu){
    await save(wait);
    await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
    await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
    await reopen();
    await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
    await wait(async()=>{
      const message=await toolbar(()=>document.querySelector('.atool [role=alert]')?.textContent);
      if(message)throw Error(message);
      return !!(await fitted());
    },'restore');
    epoch=(await state()).epoch;
    const restored=await fitted();
    if(restored.options.stopIteration!==stop.iteration||String(original)!==String(await coords(restored.id)))throw Error('Restore drift');
  }
  const saved=await call('geoda_embedding_save',{epoch,id:(await fitted()).id,indices:[1,2],fields:['TS263X','TS263Y']});
  const row=(await call('geoda_table_read',{epoch:saved.epoch,fields:saved.fields,limit:1})).rows[0];
  if(row.values.some((v,i)=>Math.abs(v-original[i])>1e-10))throw Error('Saved different step');
  return {button,progress,stop,original};
}
module.exports={tsneInterrupt};
