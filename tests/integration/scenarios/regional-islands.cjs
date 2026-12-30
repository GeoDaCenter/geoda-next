async function regionalIslands({call,menu,toolbar,drive}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ItalyBanks');
  const state=()=>call('geoda_workspace_state',{});
  const fields=['XKM','YKM'],kinds=['schc','skater','redcap'];
  const band=(name,threshold)=>call('geoda_weights',{epoch,name,action:'create',kind:'band',idField:'idd',fields:['COORD_X','COORD_Y'],threshold});
  await band('Separate523',50000);
  const n=(await state()).windows.length;
  for(const kind of kinds){
    const err=await call('geoda_view_open',{epoch,kind,fields}).then(()=>'',e=>e.message);
    if(!err.includes('Components: 14. Isolates: 6.')||(await state()).windows.length!==n)throw Error(kind+' '+err);
  }
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Clusters','skater');
  }else{
    await toolbar(()=>document.querySelector('[data-tool=clusters]').click());
    await toolbar(async()=>{
      for(let i=0;i<200&&!document.querySelector('[data-command=skater]');i++)await new Promise(r=>setTimeout(r,20));
      document.querySelector('[data-command=skater]').click();
    });
  }
  const interact=step=>drive('study',async step=>{
    const q=s=>document.querySelector('.region21 '+s);
    const wait=async f=>{for(let i=0;i<400;i++){
      if(f())return;await new Promise(r=>setTimeout(r,20))
    }throw Error(String(f)+' '+q('[role=alert]')?.textContent)};
    const first=step.endsWith(':fail');
    await wait(()=>q('[data-region-matrix]')?.textContent===(first?'Separate523':'Connected523'));
    if(first){
      q('[data-clear-variables]').click();
      await wait(()=>!q('[data-candidate]:checked'));
      for(const field of ['XKM','YKM']){
        const selector='[data-candidate][value='+field+']';
        q(selector).click();await wait(()=>q(selector).checked);
      }
    }
    if(!q('[data-candidate][value=XKM]:checked')||!q('[data-candidate][value=YKM]:checked')||
       q('[data-regional-setting=k]').value!=='5')throw Error('Lost fields');
    q('button[type=submit]').click();
    if(first){
      await wait(()=>q('[role=alert]')?.textContent.includes('14'));
      if(!q('[data-region-publish]').disabled||!q('[data-region-weights]:enabled'))throw Error('Invalid partial fit');
      return q('[role=alert]').textContent;
    }
    await wait(()=>q('[data-region-publish]:enabled'));
    if(q('[role=alert]'))throw Error('Old alert');
  },'regionalIslands523:'+step);
  const warning=await interact('fail');
  if(!warning.includes(menu?'孤立点 6':'Isolates 6'))throw Error(warning);
  await band('Connected523',155000);
  await interact('retry');
  const results={};
  for(const kind of kinds){
    const view=kind==='skater'?(await state()).windows.find(w=>w.kind===kind&&w.ready):
      (await call('geoda_view_open',{epoch,kind,fields})).view;
    if(view?.weightSources?.[0]!=='Connected523'||view.summary.counts.reduce((a,b)=>a+b,0)!==261||
        view.summary.k!==(kind==='schc'?2:5))throw Error(kind+' '+JSON.stringify(view?.summary));
    results[kind]=view.summary.counts;
  }
  return {warning,results};
}
module.exports={regionalIslands};
