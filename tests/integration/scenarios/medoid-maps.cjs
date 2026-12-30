// Vol. II figs. 7.14 and 8.8. Exercise actual cluster map publication from both entry points.
async function medoidMaps({call,menu,toolbar,drive,capture}){
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  async function wait(f){
    for(let i=0;i<520;i++){const value=await f();if(value)return value;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f)+' '+JSON.stringify((await state()).windows.map(w=>[w.kind,w.fields,w.ready,w.summary?.counts])));
  }
  const fields=['TOT_POP','WHITE','UNEMP'];
  const result={};
  for(const [kind,field,extra] of [['pam','CL267',{initialization:'lab',distance:'manhattan'}],['spectral','CL268',{affinity:'gaussian'}]]){
    const {view}=await call('geoda_view_open',{epoch,kind,fields,k:4,seed:123456789,...extra});
    const labels=(await call('geoda_cluster_rows',{epoch,id:view.id,limit:100})).rows;
    const counts=[1,2,3,4].map(id=>labels.filter(r=>r.cluster===id).length);
    let mapId;
    if(kind==='pam'){
      if(view.summary.medoids.length!==4)throw Error('Missing medoids');
      await drive('study',async()=>{
        const q=s=>document.querySelector('.atool '+s);
        for(let i=0;i<350&&!q('#analysis-publish:enabled');i++)await new Promise(r=>setTimeout(r,20));
        const el=q('[data-cluster-output]');
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'CL267');
        el.dispatchEvent(new Event('input',{bubbles:true}));
        await new Promise(requestAnimationFrame);
        q('#analysis-publish').click();
      },'medoidMaps267');
      if(!menu)await wait(()=>toolbar(()=>!!document.querySelector('[data-panel="CL267"]')));
    }else{
      if(view.options.sigma!==.57735)throw Error(JSON.stringify(view.options));
      const saved=await call('geoda_cluster_save',{epoch,id:view.id,field,openMap:true});
      if(!saved.mapId)throw Error(JSON.stringify(saved));
      mapId=saved.mapId;
    }
    const map=await wait(async()=>(await state()).windows.find(w=>w.ready&&w.kind==='mapView'&&w.fields[0]===field));
    const s=await state();
    epoch=s.epoch;
    const table=await call('geoda_table_read',{epoch,fields:[field],limit:100});
    if(mapId&&map.id!==mapId||map.options.clusterSource!==kind||map.summary.maps[0].counts.join()!==counts.join()||
        table.rows.length!==77||table.rows.some((r,i)=>r.values[0]!==labels[i].cluster)||!s.windows.some(w=>w.kind===kind))
      throw Error(JSON.stringify({kind,counts,map}).slice(0,650));
    if(kind==='pam'){
      await drive('study',async()=>{
        const q=s=>document.querySelector('.stat-view '+s);
        for(let i=0;i<300&&!q('[data-bin="0"]');i++)await new Promise(r=>setTimeout(r,20));
        if(window.study&&(!q('h3')?.textContent.includes('中心点')||!q('.map-settings')?.innerText.includes('底图')))throw Error(q('.study-tools')?.innerText);
        q('[data-bin="0"]').click();
      },'map');
      await wait(async()=>(await state()).selectedCount===counts[0]);
      if(capture)await capture('medoid-map');
    }
    if(counts.join()!==(kind==='pam'?'22,20,18,17':'48,13,12,4'))throw Error(kind+' '+counts);
    result[kind]=counts;
  }
  if((await state()).selectedCount!==result.pam[0])throw Error('Selection lost');
  return result;
}
module.exports={medoidMaps};
