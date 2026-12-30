// Old GeoDa closes the dependent views only after confirmation.
async function removeWeights({call,toolbar,menu,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  const state=()=>call('geoda_workspace_state',{});
  const weights=opts=>call('geoda_weights',{epoch,...opts});
  const wait=async fn=>{
    for(let i=0;i<400;i++){if(await fn())return;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(fn));
  };
  const open=async (kind,params)=> (await call('geoda_view_open',{epoch,kind,fields:['TOT_POP'],...params})).view;
  await weights({action:'create',name:'K4',kind:'knn',k:4});
  const keep=await open('moran',{weights:'K4'});
  const map=await open('mapView',{style:'geoquantile',k:4});
  await weights({action:'create',name:'Mutual',kind:'mutual',matrices:['K4']});
  const plan=()=>weights({action:'dependencies',name:'Mutual'});
  const first=await plan();
  if(first.dependents.length)throw Error('Unrelated view');
  const {view:chart}=await call('geoda_connectivity',{epoch,connectivity:'histogram'});
  const second=await plan();
  if(second.dependents.length!==1||second.dependents[0].id!==chart.id)throw Error(JSON.stringify(second));
  const affected=await open('moran',{weights:'Mutual'});
  let rejected=false;
  try{await weights({action:'remove',name:'Mutual',closeWindows:second.closeWindows})}catch{rejected=true}
  if(!rejected||(await plan()).dependents.length!==2)throw Error('Stale removal');
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Tools','weights22');
  }else{
    await toolbar(()=>document.querySelector('[data-menu=Tools]').click());
    await toolbar(()=>document.querySelector('[data-command=weights22]').click());
    // The connectivity histogram also mounts a manager. Wait for the new one.
    await wait(()=>toolbar(()=>document.querySelectorAll('.wm22').length===2));
  }
  async function controls(step){
    const q=s=>Array.from(document.querySelectorAll('.wm22')).at(-1)?.querySelector(s);
    const wait=async f=>{
      for(let i=0;i<500;i++){
        if(q('[role=alert]'))throw Error(q('[role=alert]').innerText);
        if(f())return;
        await new Promise(r=>setTimeout(r,25));
      }
      throw Error(String(f)+' '+q('.wm-body')?.innerText.slice(0,350));
    };
    const click=async s=>{await wait(()=>q(s)?.matches(':enabled'));q(s).click();await new Promise(requestAnimationFrame)};
    if(step==='confirm'){
      await click('#confirm-remove-weights');
      await wait(()=>q('#weights22-active:enabled')?.value==='K4'&&!q('dialog[open]'));
      return;
    }
    await wait(()=>q('[data-isolates="1"]'));
    const label=q('#weights32-isolates').textContent;
    await click('#weights22-remove');
    await wait(()=>q('dialog[open] li'));
    if(q('dialog[open]').querySelectorAll('li').length!==2)throw Error(q('dialog[open]').innerText);
    if(step==='removeWeights231'){
      await click('dialog[open] button');
      await wait(()=>!q('dialog[open]'));
    }
    return label;
  }
  const label=await drive('study',controls,'removeWeights231');
  if(label!==(menu?'选择孤立点':'Select Isolates'))throw Error(label);
  if((await plan()).dependents.length!==2||(await state()).activeWeights!=='Mutual')throw Error('Canceled');
  await drive('study',controls,'review');
  if(capture)await capture('remove','.wm22:has(dialog[open])');
  await drive('study',controls,'confirm');
  const check=async()=>{
    const s=await state();
    const ids=s.windows.map(w=>w.id);
    return s.activeWeights==='K4'&&s.weightNames.length===1&&ids.includes(keep.id)&&ids.includes(map.id)&&
      !ids.includes(affected.id)&&!ids.includes(chart.id);
  };
  await wait(check);
  const last=await weights({action:'dependencies',name:'K4'});
  const done=await weights({action:'remove',name:'K4',closeWindows:last.closeWindows});
  if(done.closed.join()!==keep.id)throw Error('Wrong views '+JSON.stringify(done));
  await wait(async()=>!(await state()).windows.some(v=>v.id===keep.id));
  const final=await state();
  if(final.weightNames.length||!final.windows.some(v=>v.id===map.id))throw Error('Map or weights');
  return {label,canceled:2,removed:2,closed:done.closed,kept:map.id};
}
module.exports={removeWeights};
