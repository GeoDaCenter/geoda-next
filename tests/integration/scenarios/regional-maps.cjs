async function regionalMaps({call,toolbar,menu,drive,capture}){
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const weights=args=>call('geoda_weights',{epoch,...args});
  await weights({action:'create',kind:'knn',k:4,idField:'area_num_1',name:'K4'});
  await weights({action:'create',kind:'inclusive',matrices:['K4'],name:'Classic230symmetric'});
  const state=()=>call('geoda_workspace_state',{});
  async function wait(f){
    for(let i=0;i<430;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f)+' '+JSON.stringify((await state()).windows.map(w=>[w.kind,w.ready,w.fields,w.options.k])));
  }
  const result={};
  for(const [kind,k,field,extra] of [
    ['scmeans',4,'CL273',{}],['schc',4,'CL274',{completeTree:true,regionPage:'tree'}],
    ['skater',5,'CL275',{minRegionSize:10,completeTree:true}],['redcap',5,'CL276',{}]]){
    const {view}=await call('geoda_view_open',{epoch,kind,k,weights:'active',fields:['TOT_POP','WHITE','UNEMP'],...extra});
    const members=(await call('geoda_cluster_rows',{epoch,id:view.id})).rows;
    if(kind==='schc'){
      await drive('study',async()=>{
        const q=s=>[...document.querySelectorAll('.region21 '+s)].at(-1);
        for(let i=0;i<300&&(!q('[data-region-publish]')||q('[data-region-publish]').disabled);i++)await new Promise(r=>setTimeout(r,25));
        const el=q('[data-region-field]');
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'CL274');
        el.dispatchEvent(new Event('input',{bubbles:true}));
        await new Promise(requestAnimationFrame);
        q('[data-region-publish]').click();
      },'regionalMaps273');
      if(menu)await drive('study',()=>true,'map');
      else await wait(()=>toolbar(()=>!!document.querySelector('[data-panel="CL274"]')));
      epoch=(await state()).epoch;
    }else{
      const saved=await call('geoda_cluster_save',{epoch,id:view.id,field,openMap:true});
      if(!saved.mapId)throw Error(JSON.stringify(saved));
      epoch=saved.epoch;
    }
    const map=await wait(async()=>(await state()).windows.find(w=>w.ready&&w.kind==='mapView'&&w.fields[0]===field));
    const restored=await wait(async()=>(await state()).windows.find(w=>w.ready&&w.kind===kind));
    const counts=map.summary.maps[0].counts;
    if(map.options.clusterSource!==kind||counts.join()!==view.summary.counts.join()||
        restored.options.regionPage!==view.options.regionPage)throw Error(JSON.stringify([view.summary.counts,counts,restored.options]));
    const {rows}=await call('geoda_table_read',{epoch,fields:[field],limit:100});
    if(rows.length!==77||rows.some((r,i)=>r.values[0]!==members[i].cluster))throw Error('Saved labels '+field);
    if(kind!=='scmeans'){
      const tree=completeTree=>call('geoda_cluster_tree',{epoch,id:restored.id,completeTree});
      if((await tree(true)).edges!==76||(await tree(false)).edges!==77-k)throw Error('Tree '+kind);
    }
    result[kind]=counts;
  }
  if(capture)await capture('regional-map','[data-panel="CL276"]');
  return result;
}
module.exports={regionalMaps};
