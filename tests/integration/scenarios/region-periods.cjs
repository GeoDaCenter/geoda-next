async function regionPeriods({call,menu,drive,toolbar,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const fields=['p_PJOB00','p_PJOB10','p_PJOB20'];
  await call('geoda_time_group',{epoch,name:'p_PJOB',fields,labels:['2000','2010','2020']});
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<400;i++){const r=await f();if(r)return r;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  const result={};
  for(const kind of ['scmeans','schc','skater','redcap']){
    const {view}=await call('geoda_view_open',{epoch,kind,k:3,fields,...(kind==='scmeans'?{starts:10}:{regionPage:'summary'})});
    const labels=['2000','2010','2020'].map(y=>'p_PJOB ('+y+')');
    if(view.summary.inputLabels?.join()!==labels.join())throw Error('Period labels '+kind);
    const floor=await drive('study',async()=>{
      const q=s=>document.querySelector('.region21 '+s);
      const wait=async f=>{
        for(let i=0;i<500;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
        throw Error(String(f)+' '+q('[role=alert]')?.textContent);
      };
      await wait(()=>q('[data-regional-group]'));
      const el=k=>q('[data-regional-setting='+k+']');
      if(!q('article').textContent.includes('p_PJOB (2020)')||!q('[data-region-weights]'))throw Error('Missing controls');
      if(!el('boundField')){
        q('[data-region-weights]').click();
        return null;
      }
      q('[aria-label="Minimum Bound"]').click();
      await wait(()=>el('boundField').matches(':enabled'));
      if(el('boundField').value||el('boundField').validity.valid||el('bound')||
        el('minSize')?.matches(':enabled'))throw Error('Bound must be explicit');
      const year=document.querySelector('[data-study=skater]')?2020:2010;
      const sel=el('boundField');
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(sel,'p_PJOB'+String(year).slice(2));
      sel.dispatchEvent(new Event('change',{bubbles:true}));
      await wait(()=>el('bound'));
      const floor=+el('bound').value;
      if(sel.selectedOptions[0].text!=='p_PJOB ('+year+')'||Math.abs(floor-(year===2010?2352.44:2670.29))>.005)
        throw Error('Floor '+floor);
      q('button[type=submit]').click();
      await wait(()=>q('[data-bound-totals],[data-sc-bound]'));
      return floor;
    },'regionPeriods421');
    if(kind==='schc'){
      const mgr=await wait(async()=> (await state()).windows.find(w=>w.kind==='weights22'));
      await drive('study',async()=>{
        if(!document.querySelector('.wm22 #weights22-new'))throw Error('Manager');
      },'manager');
      await call('geoda_view_close',{epoch,id:mgr.id});
      if(!(await state()).windows.some(w=>w.id===view.id&&w.ready))throw Error('Lost SCHC');
      result[kind]=view.summary.counts;
    }else{
      const updated=await wait(async()=> (await state()).windows.find(w=>w.id===view.id&&w.ready&&w.summary.boundLabel));
      const sums=updated.summary.boundSums??updated.summary.bound.final;
      if(updated.summary.boundLabel!==labels[kind==='skater'?2:1]||Math.abs(sums.reduce((a,b)=>a+b,0)-10*floor)>.0001)
        throw Error('Mismatched field '+kind+' '+sums);
      result[kind]={floor,sums};
      if(capture&&kind==='skater')await capture('bound','[data-bound-totals]');
    }
    await call('geoda_view_close',{epoch,id:view.id});
  }
  return result;
}
module.exports={regionPeriods};
