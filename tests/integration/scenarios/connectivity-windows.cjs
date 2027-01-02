// Independent windows stay bound to a matrix across changes to the active weights.
async function connectivityWindows({call,toolbar,drive,menu,capture,studyById=(_,fn,args)=>drive('study',fn,args)}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const weights=(action,name,extra={})=>call('geoda_weights',{epoch,action,name,...extra});
  const wait=async f=>{
    for(let i=0;i<360;i++){if(await f())return;await new Promise(r=>setTimeout(r,30))}
    throw Error(String(f)+' '+JSON.stringify((await state()).windows).slice(0,1500));
  };
  const rook='ChicagoRook343',queen='Queen344';
  await weights('create',queen,{kind:'queen'});
  await weights('create',rook,{kind:'rook',idField:'area_num_1'});
  if(menu)menu('Tools','weights22');
  else{
    await toolbar(()=>document.querySelector('[data-menu=Tools]').click());
    await toolbar(()=>document.querySelector('[data-command=weights22]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('.wm22 [data-open-connectivity]')));
  }
  await drive('study',async()=>{
    const host=document.querySelector('.wm22:not([data-standalone])');
    for(const v of ['histogram','map','graph']){
      const selector='[data-open="'+v+'"]:enabled';
      for(let i=0;i<200&&!host.querySelector(selector);i++){
        if(host.querySelector('[role=alert]'))throw Error(host.querySelector('[role=alert]').innerText);
        await new Promise(r=>setTimeout(r,30));
      }
      host.querySelector(selector).click();
    }
    if(host.querySelector('.wm-chart,.wm-viewport,[data-connectivity],.wm-tabs')||
      host.querySelectorAll('[data-open]').length!==3)throw Error('Expected just three launchers, no embedded views');
  },'connectivityWindows344');
  const pinned=async()=>(await state()).windows.filter(w=>w.ready&&w.options?.weightsName===rook);
  await wait(async()=>(await pinned()).length===3);
  let original=await pinned();
  if(original.map(w=>w.options.connectivity).sort().join()!=='graph,histogram,map')throw Error('Missing views');
  const graph=await drive('study',async()=>{
    const root=document.querySelector('.wm22[data-standalone=graph]');
    if(!root||root.querySelector('.wm-options,#weights22-new,#weights22-remove'))throw Error('Embedded manager');
    return [root.querySelector('.lisa-bar h3').textContent,root.querySelectorAll('circle[data-slot]').length];
  },'graph');
  if(graph[1]!==77||!graph[0].includes(rook))throw Error(JSON.stringify(graph));
  if(capture)await capture('graph','.wm22[data-standalone=graph] svg');
  const manager=(await state()).windows.find(w=>w.kind==='weights22'&&!w.options?.weightsName);
  const windowFor=kind=>kind==='manager'?manager:original.find(w=>w.options.connectivity===kind);
  const interact=(kind,action,size)=>studyById(windowFor(kind).id,async ({kind,action,size})=>{
    const root=document.querySelector(kind==='manager'?'.wm22:not([data-standalone])':'.wm22[data-standalone='+kind+']');
    if(!root)throw Error('Wrong window for '+kind);
    const q=s=>root.querySelector(s);
    if(action==='close'){q('.study-close:last-child').click();return}
    if(kind==='manager'){q('[data-open='+action+']:enabled').click();return}
    const chart=kind==='histogram'?'.wm-chart':'.wm-viewport svg';
    if(size&&root.closest('.floating'))Object.assign(root.closest('.floating').style,{width:size[0]+'px',height:size[1]+'px'});
    for(let i=0;i<240;i++){
      const box=q(chart)?.getBoundingClientRect();
      const frame=root.getBoundingClientRect();
      if(box?.width>100&&box.height>100&&(!size||Math.abs(frame.width-size[0])<12&&Math.abs(frame.height-size[1])<12))break;
      if(i===239)throw Error('No resized '+kind+' chart '+JSON.stringify(box));
      await new Promise(r=>setTimeout(r,20));
    }
    if(action==='read'){
      if(kind==='histogram')return [...root.querySelectorAll('[data-degree]')].reduce((n,b)=>n+Number(b.dataset.selected),0);
      return root.querySelectorAll(kind==='map'?'path[stroke="#101820"][data-related=false]':'circle[r="4"]').length;
    }
    const el=q(action);
    const r=el.getBoundingClientRect();
    for(const type of ['pointerdown','pointerup'])el.dispatchEvent(new PointerEvent(type,{bubbles:true,button:0,
      buttons:type==='pointerdown'?1:0,pointerId:7,clientX:r.x+r.width/2,clientY:r.y+r.height/2}));
  },{kind,action,size},size);
  const kinds=['histogram','map','graph'];
  const linked=async n=>wait(async()=>{
    if((await state()).selectedCount!==n)return false;
    const counts=await Promise.all(kinds.map(k=>interact(k,'read')));
    return counts.every(count=>count===n);
  });
  for(const kind of kinds){
    await interact(kind,'read',[475,385]);
    await interact(kind,'read',[685,495]);
  }
  await interact('histogram','[data-degree="4"] rect');
  await linked(20);
  await interact('map','path[data-slot="0"]');
  await linked(1);
  const first=(await state()).selectedKeys[0];
  await interact('graph','circle[data-slot="1"]');
  await wait(async()=>(await state()).selectedKeys[0]!==first);
  await linked(1);
  const brush=await call('geoda_spatial_select',{epoch,revision:(await state()).revision,
    shape:'rectangle',bounds:[.25,.25,.75,.75]});
  if(brush.selectedCount<=1||brush.selectedCount>=77)throw Error('Expected a partial map selection');
  await linked(brush.selectedCount);
  for(const kind of kinds){
    const old=windowFor(kind);
    await interact(kind,'close');
    await wait(async()=>!(await state()).windows.some(w=>w.id===old.id));
    const peers=original.filter(w=>w!==old);
    await interact('manager',kind);
    await wait(async()=>(await pinned()).length===3);
    original=await pinned();
    if(!windowFor(kind)||windowFor(kind).id===old.id||!peers.every(w=>original.some(v=>v.id===w.id)))
      throw Error('Reopening '+kind+' affected another window');
    await linked(brush.selectedCount);
  }
  await interact('manager','close');
  await wait(async()=>!(await state()).windows.some(w=>w.id===manager.id));
  await linked(brush.selectedCount);
  if(menu)menu('Tools','weights22');
  else{
    await toolbar(()=>document.querySelector('[data-menu=Tools]').click());
    await toolbar(()=>document.querySelector('[data-command=weights22]').click());
  }
  await wait(async()=>(await state()).windows.some(w=>w.kind==='weights22'&&w.ready&&!w.options?.weightsName));
  await weights('activate',queen);
  await wait(async()=>(await state()).activeWeights===queen);
  const plan=await weights('dependencies',rook);
  if(plan.dependents.length!==3||(await weights('dependencies',queen)).dependents.length)throw Error('Binding '+JSON.stringify(plan));
  const hist=original.find(v=>v.options.connectivity==='histogram');
  const {histogram}=await call('geoda_connectivity',{epoch,id:hist.id,intervals:4});
  if(histogram.bins.map(b=>b.count).join()!=='16,39,20,2')throw Error('Changed histogram');
  let rejected=false;
  try{await call('geoda_connectivity',{epoch,weightsName:'Unavailable'})}catch{rejected=true}
  if(!rejected)throw Error('Missing weights accepted');
  const review=await weights('dependencies',rook);
  await weights('remove',rook,{closeWindows:review.closeWindows});
  const final=await state();
  if(final.activeWeights!==queen||final.windows.some(w=>original.some(o=>o.id===w.id))||
    !final.windows.some(w=>w.kind==='weights22'))throw Error('Removed unrelated windows');
  return {graph,windows:original.map(v=>v.options.connectivity),closed:review.dependents.length};
}
module.exports={connectivityWindows};
