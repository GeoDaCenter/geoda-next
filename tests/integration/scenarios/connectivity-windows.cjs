// Independent windows stay bound to a matrix across changes to the active weights.
async function connectivityWindows({call,toolbar,drive,menu,capture}){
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
      await new Promise(r=>setTimeout(r,140));
    }
  },'connectivityWindows344');
  const pinned=async()=>(await state()).windows.filter(w=>w.ready&&w.options?.weightsName===rook);
  await wait(async()=>(await pinned()).length===3);
  const original=await pinned();
  if(original.map(w=>w.options.connectivity).sort().join()!=='graph,histogram,map')throw Error('Missing views');
  const graph=await drive('study',async()=>{
    const root=document.querySelector('.wm22[data-standalone=graph]');
    if(!root||root.querySelector('.wm-options,#weights22-new,#weights22-remove'))throw Error('Embedded manager');
    return [root.querySelector('.lisa-bar h3').textContent,root.querySelectorAll('circle[data-slot]').length];
  },'graph');
  if(graph[1]!==77||!graph[0].includes(rook))throw Error(JSON.stringify(graph));
  if(capture)await capture('graph','.wm22[data-standalone=graph] svg');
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
