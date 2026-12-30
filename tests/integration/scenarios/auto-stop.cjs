async function autoStop({call,menu,menuItems,toolbar,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Ceara');
  if(menuItems)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  await menu('File','preferences');
  const label=await drive('study',async()=>{
    const q=s=>document.querySelector(s),tick=()=>new Promise(requestAnimationFrame);
    q('#pref-tab-Data').click();await tick();
    const el=q('#pref-auto-weight-stop');
    if(+el.value!==0.0001)throw Error('Default criterion');
    const set=async v=>{
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,v);
      el.dispatchEvent(new Event('input',{bubbles:true}));await tick();
      q('#pref-apply').click();await tick();
    };
    for(const bad of ['','0','-1','1']){
      await set(bad);
      if(!q('.pref128 [role=alert]')||!el.matches('[aria-invalid=true]'))throw Error('Accepted '+bad);
    }
    await set('0.0625');
    if(!q('.pref128 [role=status]'))throw Error('Criterion not saved');
    const label=el.closest('label').innerText;
    q('#pref-defaults').click();await tick();
    if(+el.value!==0.0001)throw Error('Reset');
    q('.pref128 footer button:nth-child(2)').click();
    return label;
  },'autoStop492');
  if(label.trim()!==(menuItems?'自动加权停止条件':'Stop criterion for auto-weighting'))throw Error(label);
  await menu('Clusters','scmeans');
  const ui=await drive('study',async()=>{
    const q=s=>document.querySelector('.region21 '+s);
    const wait=async f=>{
      for(let i=0;i<1000;i++){
        if(f())return;
        if(q('[role=alert]'))throw Error(q('[role=alert]').innerText);
        await new Promise(r=>setTimeout(r,25));
      }
      throw Error(String(f));
    };
    await wait(()=>q('[data-centroids]'));
    q('[data-centroids]').click();
    await wait(()=>q('[data-optimize]'));
    q('[data-assess]').click();await new Promise(requestAnimationFrame);
    q('[data-optimize]').click();
    await wait(()=>q('[data-stop-criterion]')&&q('[data-assessment]'));
    const details=q('[data-assessment] details');
    details.querySelector('summary').click();
    const header=details.querySelector('thead').innerText;
    if(!/Connected components|连通分量数/.test(header))throw Error(header);
    const trials=details.querySelectorAll('[data-weight-step]').length;
    if(!details.textContent.includes('0.0625')||trials!==4)throw Error(details.textContent.slice(0,450));
    return {stop:+q('[data-stop-criterion]').textContent,weight:+q('[data-auto-weight]').textContent,
      slider:+q('[type=range]').value,trials};
  },'scmeans178');
  if(ui.weight!==.9375||ui.slider!==.93||ui.stop!==.0625)throw Error(JSON.stringify(ui));
  if(capture)await capture('criterion','[data-stop-criterion]');
  const w=(await call('geoda_workspace_state',{})).windows.find(w=>w.kind==='scmeans'&&w.ready);
  if(w.options.autoWeightStop!==ui.stop||w.summary.trials!==4)throw Error('Missing window criterion');
  const update=args=>call('geoda_view_update',{epoch,id:w.id,...args}).then(r=>r.view);
  for(const bad of [{autoWeightStop:0},{autoWeightStop:1},{autoWeightStop:.1,spatialMode:'manual'}]){
    let rejected=false;try{await update(bad)}catch{rejected=true}
    if(!rejected)throw Error('Accepted '+JSON.stringify(bad));
  }
  const finer=await update({autoWeightStop:.015625});
  if(finer.summary.trials!==6||finer.summary.autoWeightStop!==.015625||finer.summary.weight!==.890625)
    throw Error('Finer '+JSON.stringify(finer.summary).slice(-360));
  const manual=await update({spatialMode:'manual',weight:.53});
  if(manual.options.autoWeightStop!=null||manual.summary.trials!=null||manual.summary.applied!==.53)throw Error('Manual');
  return {label,ui,finer:finer.summary.weight,trials:finer.summary.trials,manual:manual.summary.applied};
}
module.exports={autoStop};
