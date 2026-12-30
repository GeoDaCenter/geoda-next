async function indicatorPeriods({call,menu,drive,toolbar,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const fields=['CATMAX10','CATMAX20'],labels=['CATMAX (2010)','CATMAX (2020)'];
  await call('geoda_time_group',{epoch,name:'CATMAX',fields,labels:['2010','2020']});
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<400;i++){const r=await f();if(r)return r;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  const {view:co}=await call('geoda_view_open',{epoch,kind:'colocation',fields});
  if(menu)await menu('Clusters','match22');
  else{
    await toolbar(()=>document.querySelector('[data-tool=clusters]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=match22]')));
    await toolbar(()=>document.querySelector('[data-command=match22]').click());
  }
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=match22] '+s);
    const wait=async f=>{
      for(let i=0;i<500;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('[role=alert]')?.textContent);
    };
    await wait(()=>q('[data-regional-setting=origin]'));
    const choose=async (key,year)=>{
      const select=q('[data-regional-setting='+key+']');
      const value='field:CATMAX'+year;
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(select,value);
      select.dispatchEvent(new Event('change',{bubbles:true}));
      await wait(()=>select.selectedOptions[0]?.textContent==='CATMAX (20'+year+')');
    };
    await choose('origin','10');
    await choose('target','20');
    await wait(()=>q('[data-origin-check="0"]'));
    q('[data-origin-check="0"]').click();
    await wait(()=>q('button[type=submit]:enabled'));
    q('button[type=submit]').click();
    await wait(()=>q('[data-unmatched="547"]'));
    if(document.querySelectorAll('[data-study=match22] [data-regions]').length!==1)throw Error('Single result map');
  },'indicatorPeriods423');
  const match=await wait(async()=> (await state()).windows.find(w=>w.kind==='match22'&&w.ready));
  if(match.summary.indicatorLabels?.join()!==labels.join()||match.summary.matched!==23||match.summary.targetIds.length!==9)
    throw Error('Match labels or counts');
  if(capture)await capture('match','[data-unmatched]');
  await call('geoda_view_close',{epoch,id:match.id});
  const {view:repair}=await call('geoda_view_open',{epoch,kind:'makespatial',fields:['p_PJOB00','p_PJOB10'],indicator:fields[0],weights:'queen'});
  if(repair.summary.indicatorLabel!==labels[0]||repair.summary.components.some(n=>n!==1))throw Error('Make Spatial');
  await call('geoda_view_close',{epoch,id:repair.id});
  const {view:valid}=await call('geoda_view_open',{epoch,kind:'validity22',fields:[],originIndicator:'field:'+fields[1],weights:'queen',targetIndicator:''});
  const {text}=await call('geoda_validation_report',{epoch,id:valid.id});
  if(!text.includes(labels[1])||valid.summary.indicatorLabels?.join()!==labels[1]||valid.summary.ids.length!==9)throw Error('Validation '+text.slice(0,120));
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=validity22] '+s);
    const list=q('[data-regional-setting=origin]');
    if(list?.size!==6||!list.selectedOptions[0]?.textContent.includes('CATMAX (2020)')||
      list.querySelector('option[value="field:p_PJOB10"]'))throw Error('Indicator list');
    q('[data-region-weights]').click();
  },'indicatorPeriods423');
  const mgr=await wait(async()=> (await state()).windows.find(w=>w.kind==='weights22'));
  await drive('study',async()=>{
    if(!document.querySelector('.wm22 #weights22-new'))throw Error('Manager');
  },'manager');
  await call('geoda_view_close',{epoch,id:mgr.id});
  const windows=(await state()).windows;
  if(![co,valid].every(v=>windows.some(w=>w.ready&&w.id===v.id&&w.kind===v.kind)))throw Error('Lost independent view');
  return {matched:match.summary.matched,unmatched:match.summary.unmatched,labels,components:repair.summary.components,validation:valid.summary.ids};
}
module.exports={indicatorPeriods};
