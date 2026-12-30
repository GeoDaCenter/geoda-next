async function centroidSetup({call,toolbar,menu,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const fields=['TOT_POP','WHITE','UNEMP'];
  const result={};
  for(const kind of ['pam','spectral']){
    const extra=kind==='pam'?{initialization:'lab',distance:'manhattan'}:{neighborCount:5,starts:12,maxIterations:300};
    const {view}=await call('geoda_view_open',{epoch,kind,fields,k:4,seed:123456789,...extra});
    await drive('study',async()=>{
      const q=s=>document.querySelector('.atool '+s);
      for(let i=0;i<350&&!q('[data-parameters]');i++)await new Promise(r=>setTimeout(r,20));
      q('[data-parameters]').click();
      await new Promise(requestAnimationFrame);
      q('[data-centroid-setup]').click();
    },'centroidSetup418');
    await drive('study',async()=>{
      const q=s=>document.querySelector('.region21 '+s);
      const wait=async f=>{
        for(let i=0;i<350;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
        throw Error(String(f)+' '+document.querySelector('.region21')?.innerText.slice(-300)+' '+document.querySelector('.atool [role=alert]')?.textContent);
      };
      await wait(()=>q('[data-weighting-method]'));
      const setting=name=>q('[data-regional-setting='+name+']').value;
      if(!q('[data-centroids]').checked||+setting('weight')!==1||+setting('k')!==4||
          document.querySelectorAll('.region21 [data-candidate]:checked').length!==3||q('[data-auto-weight]'))
        throw Error('Draft '+document.querySelector('.region21').innerText.slice(0,350));
      const el=q('input[type=range][step=".01"]');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'.45');
      el.dispatchEvent(new Event('input',{bubbles:true}));
      await wait(()=>+setting('weight')===.45);
      q('button[type=submit]').click();
      await wait(()=>q('[data-auto-weight]'));
    },'scmeans178');
    const {windows}=await state();
    const w=windows.find(w=>w.kind==='scmeans'&&w.ready);
    if(!windows.some(item=>item.id===view.id&&item.ready)||w?.options.method!==kind||
        w.fields.join()!==fields.join()||w.options.seed!==123456789||w.summary.applied!==.45||
        w.summary.counts.length!==4||w.summary.counts.reduce((a,b)=>a+b)!==77||
        kind==='spectral'&&(w.options.neighbors!==5||w.options.starts!==12))
      throw Error(JSON.stringify(windows.map(v=>[v.kind,v.options,v.fields,v.summary?.counts])));
    result[kind]=w.summary.counts;
    if(capture&&kind==='pam')await capture('weighted','[data-auto-weight]');
    for(const id of [w.id,view.id])await call('geoda_view_close',{epoch,id});
    const {view:again}=await call('geoda_view_open',{epoch,kind:'scmeans',fields,clusterMethod:kind,spatialMode:'manual',
      weight:.45,weights:'queen',seed:123456789,k:4,...(kind==='spectral'?extra:{})});
    if(again.summary.counts.join()!==result[kind].join())throw Error('Command mismatch');
    await call('geoda_view_close',{epoch,id:again.id});
  }
  return result;
}
module.exports={centroidSetup};
