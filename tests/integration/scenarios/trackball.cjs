async function trackball({toolbar,call,drive,menu,save,reopen,capture}){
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
  const roll=await drive('study',async()=>{
    const q=s=>document.querySelector('.m20 '+s),el=q('canvas[data-layer=fallback]');
    const draw=async(from,to)=>{
      const r=el.getBoundingClientRect();
      const send=(type,[x,y])=>el.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:1,button:0,
        clientX:r.left+el.clientWidth*x,clientY:r.top+el.clientHeight*y}));
      send('pointerdown',from);send('pointermove',to);send('pointerup',to);
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    };
    await draw([.5,.5],[.7,.32]);await draw([.1,.15],[.38,.03]);
    return Number(q('[data-roll]').value);
  },'trackball250');
  if(Math.abs(roll-(-35))>1)throw Error('Unexpected roll '+roll);
  const pose=await wait(async()=>{const v=await current();return Math.abs(v.options.roll-roll)<=1&&v.options});
  if((await state()).revision!==revision)throw Error('Drag changed selection');
  if(capture)await capture('trackball','.m20[data-explore="3d"]');
  const png=await call('geoda_plot_image',{epoch,id,part:'plot'});
  if(png.width<250||png.height<240)throw Error('No rotated image');
  let rejected=false;
  try{await call('geoda_view_update',{epoch,id,roll:181})}catch{rejected=true}
  if(!rejected)throw Error('Invalid roll');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));

  const next=await wait(current);
  if(next.options.roll!==pose.roll||next.options.angles.join()!==pose.angles.join())throw Error('3D restore');
  const version=(await state()).epoch;
  await call('geoda_view_update',{epoch:version,id:next.id,roll:90,angles:[0,0],brushCenter:[0,0,0],brushSize:[.2,.2,.2]});
  const field=await drive('study',async()=>{
    const q=s=>document.querySelector('.m20 '+s),el=q('canvas[data-layer=fallback]');
    for(let i=0;i<100&&q('[data-roll]')?.value!=='90';i++)await new Promise(r=>setTimeout(r,20));
    const r=el.getBoundingClientRect();
    const send=(type,dx)=>el.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:7,button:0,ctrlKey:true,
      clientX:r.left+r.width/2+dx,clientY:r.top+r.height/2}));
    send('pointerdown',0);send('pointermove',26);send('pointerup',26);
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    return [0,1,2].map(i=>Number(q('[data-cube-axis=center'+i+']').value));
  },'trackball250');
  if(field[0]!==0||!(field[1]<0)||field[2]!==0)throw Error('Rolled box '+field);
  await drive('study',()=>{document.querySelector('[data-reset-3d]').click();return true},'trackball250');
  await wait(async()=>{const {options:o}=await current();return !o.roll&&o.angles.every(v=>v===0)&&o.zoom===1});
  return {angles:pose.angles,roll:pose.roll,field,png:[png.width,png.height],restored:true};
}
module.exports={trackball};
