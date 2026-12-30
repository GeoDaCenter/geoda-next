async function weightedHierarchy({call,toolbar,menu,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const fields=['TOT_POP','WHITE','UNEMP'];
  const result={};
  const labels=async id=>(await call('geoda_cluster_rows',{epoch,id,limit:100})).rows.map(r=>r.cluster);
  for(const kind of ['kmeans','kmedians','ward']){
    const extra=kind==='ward'?{linkage:'average',distance:'manhattan'}:{seed:123,starts:16,maxIterations:200};
    const {view}=await call('geoda_view_open',{epoch,kind,fields,k:4,...extra});
    await drive('study',async()=>{
      const q=s=>document.querySelector('.gdn-models '+s);
      for(let i=0;i<350&&!q('[data-parameters]');i++)await new Promise(r=>setTimeout(r,20));
      if(q('[data-parameters]').getAttribute('aria-expanded')==='false')q('[data-parameters]').click();
      await new Promise(requestAnimationFrame);
      q('[data-spatial21]').click();
    },'weightedHierarchy419');
    await drive('study',async()=>{
      const q=s=>document.querySelector('.region21 '+s);
      const wait=async f=>{
        for(let i=0;i<350;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
        throw Error(String(f)+' '+document.querySelector('.region21')?.innerText.slice(-330));
      };
      const el=name=>q('[data-regional-setting='+name+']');
      await wait(()=>el('weight'));
      if(+el('weight').value!==1||+el('k').value!==4||!q('[data-centroids]').checked)throw Error('Draft');
      if(el('method').value==='ward'){
        if(el('linkage').value!=='average'||el('distance').value!=='manhattan'||el('distance').disabled)throw Error('Linkage');
      }else if(+el('seed').value!==123||+el('starts').value!==16||+el('iterations').value!==200)throw Error('Search');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el('weight'),'.35');
      el('weight').dispatchEvent(new Event('input',{bubbles:true}));
      await wait(()=>+el('weight').value===.35);
      q('button[type=submit]').click();
      await wait(()=>q('[data-auto-weight]'));
    },'scmeans178');
    const {windows}=await call('geoda_workspace_state',{});
    const w=windows.find(w=>w.kind==='scmeans'&&w.ready);
    if(!windows.some(v=>v.id===view.id&&v.ready)||w?.options.method!==kind||
        w.summary.applied!==.35||w.fields.join()!==fields.join())throw Error('Missing fit '+kind);
    const ids=await labels(w.id);
    if(ids.length!==77||new Set(ids).size!==4)throw Error('Labels');
    result[kind==='ward'?'average':kind]=w.summary.counts;
    if(kind==='ward'){
      if(capture)await capture('average','[data-auto-weight]');
      const a=await labels(view.id);
      await call('geoda_view_update',{epoch,id:w.id,weight:0});
      const b=await labels(w.id);
      if(b.length!==77||a.some((v,i)=>a.some((u,j)=>(u===v)!==(b[i]===b[j]))))throw Error('Zero-weight partition');
      for(const linkage of ['single','complete','ward']){
        const {view:fit}=await call('geoda_view_update',{epoch,id:w.id,weight:.35,linkage});
        if(fit.options.linkage!==linkage||fit.options.distance!==(linkage==='ward'?'euclidean':'manhattan'))throw Error(linkage);
        result[linkage]=fit.summary.counts;
      }
      let rejected=false;
      try{await call('geoda_view_update',{epoch,id:w.id,distance:'manhattan'})}catch{rejected=true}
      if(!rejected)throw Error('Ward accepted Manhattan');
    }
    for(const id of [w.id,view.id])await call('geoda_view_close',{epoch,id});
  }
  return result;
}
module.exports={weightedHierarchy};
