async function cubeCamera({toolbar,call,drive,menu,save,reopen,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const wait=async f=>{
    for(let i=0;i<400;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const current=async()=> (await state()).windows.find(w=>w.kind==='3d'&&w.ready);
  const {view}=await call('geoda_view_open',{epoch,kind:'3d',fields:['peduc_20','pserv_20','pepov_20'],projectTo:[2],rotate:true});
  const id=view.id;
  const revision=(await state()).revision;
  const png=async()=> (await call('geoda_plot_image',{epoch,id,part:'plot'})).base64;
  const original=await png();
  const delta=await drive('study',async()=>{
    const q=s=>document.querySelector('.m20 '+s),el=q('canvas[data-layer=fallback]');
    const r=el.getBoundingClientRect();
    const send=(type,button,buttons,x,y)=>el.dispatchEvent(new PointerEvent(type,{pointerId:12,bubbles:true,cancelable:true,
      clientX:r.left+180+x,clientY:r.top+180+y,button,buttons}));
    const frame=()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
    send('pointerdown',2,2,0,0);send('contextmenu',2,2,0,0);send('pointermove',-1,2,0,32);
    send('pointerup',2,0,0,32);await frame();
    if(q('.lisa-actions:not([hidden])'))throw Error('Menu on zoom');
    send('pointerdown',0,1,0,0);send('pointermove',2,3,0,0);send('contextmenu',2,3,0,0);
    send('pointermove',-1,3,63,-39);send('pointermove',2,1,63,-39);send('pointerup',0,0,63,-39);
    await frame();
    if(q('.lisa-actions:not([hidden])'))throw Error('Menu on pan');
    send('pointerdown',2,2,0,0);send('contextmenu',2,2,0,0);send('pointerup',2,0,0,0);
    await frame();
    if(!q('.lisa-actions:not([hidden])'))throw Error('Right click lost');
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    return [63/el.clientWidth,-39/el.clientHeight];
  },'cubeCamera367');
  const pose=await wait(async()=>{const v=await current();return v?.options.pan?.[0]&&v.options});
  if(pose.pan.some((v,i)=>Math.abs(v-delta[i])>1e-6)||Math.abs(pose.zoom-Math.exp(.256))>1e-6||
     pose.angles.join()!=='0,0'||pose.roll!==0||(await state()).revision!==revision)throw Error(JSON.stringify({pose,delta}));
  if(original===await png())throw Error('Export did not follow the camera');
  if(capture)await capture('camera','.m20[data-explore="3d"]');
  if(await call('geoda_view_update',{epoch,id,pan:[1.1,0]}).then(()=>true,()=>false))throw Error('Pan out of range');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));

  const next=await wait(current);
  if(next.options.pan.join()!==pose.pan.join()||next.options.zoom!==pose.zoom)throw Error('3D restore');
  const update=await call('geoda_view_update',{epoch:(await state()).epoch,id:next.id,pan:[-.25,.125],zoom:.8});
  if(update.view.options.pan.join()!=='-0.25,0.125')throw Error('Pan update');
  await drive('study',()=>{document.querySelector('[data-reset-3d]').click();return true},'cubeCamera367');
  await wait(async()=>{const {options:o}=await current();return o.pan.join()==='0,0'&&o.zoom===1});
  return {pan:pose.pan,zoom:pose.zoom,restored:true};
}
module.exports={cubeCamera};
