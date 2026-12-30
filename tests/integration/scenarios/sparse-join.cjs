async function sparseJoin({call,toolbar,menu,drive,capture}){
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const open=async(kind,fields,options={})=>(await call('geoda_view_open',{epoch,kind,fields,permutations:999,seed:123456789,ranges:6,...options})).view;
  const map=(id,page=0)=>call('geoda_lisa_map',{epoch,id,map:'significance',output:'rows',page});
  const read=async fields=>{
    const all=[];
    for(let offset=0;offset<570;offset+=100)all.push(...(await call('geoda_table_read',{epoch,fields,offset,limit:100})).rows);
    if(all.length!==570)throw Error('Short table');
    return all;
  };
  const pair=await open('quantileMulti',['peduc_20','ppov_20'],{quantiles:['QT1','QT2'].map(field=>({field,k:5,at:1}))});
  if(pair.summary.cuts.join()!=='531,9,11,19'||pair.summary.sites!==69)throw Error(JSON.stringify(pair.summary.cuts));
  epoch=(await call('geoda_lisa_save',{epoch,id:pair.id,indicatorFields:['QT1','QT2']})).epoch;
  const indicators=await read(['QT1','QT2']);
  if(indicators.filter(r=>r.values[0]===1).length!==115||indicators.filter(r=>r.values[1]===1).length!==114||
     indicators.filter(r=>r.values.every(n=>n===1)).length!==69)throw Error('Co-location counts');
  if(await open('joinBi',['QT1','QT2']).then(()=>true,()=>false))throw Error('Overlapping columns');
  const co=await open('joinCo',['QT1','QT2']);
  if(co.summary.cuts.join()!==pair.summary.cuts.join()||co.summary.tested!==61||co.summary.joinPopulation!==115)throw Error(JSON.stringify([co.summary.cuts,co.summary.tested,co.summary.joinPopulation]));
  const run=fn=>drive('study',fn,'sparseJoin469');
  const bounds=await run(async()=>{
    const q=s=>document.querySelector('[data-study=joinCo] '+s);
    const wait=async f=>{for(let i=0;i<250;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
    for(const s of ['#lisa26-options','#lisa-filter-menu','#lisa26-inference','[value=fdr]','#lisa26-apply']){
      await wait(()=>q(s));q(s).click();
      if(s==='[value=fdr]')await wait(()=>q(s).checked);
      if(s==='#lisa26-inference'){
        await wait(()=>q('[data-bound=bonferroni]'));
        if(+q('[data-bound=bonferroni]').textContent!==.000434783||+q('[data-bound=fdr]').textContent!==.04)throw Error('Co-location bounds');
      }
    }
    await wait(()=>!q('.lisa-popup'));
    for(const s of ['#lisa26-options','#lisa26-select','#lisa26-cores']){await wait(()=>q(s)&&!q(s).disabled);q(s).click()}
    return q('.lisa-summary').textContent;
  });
  let state;
  for(let i=0;i<120;i++){
    state=await call('geoda_workspace_state',{});
    if(state.selectedKeys.length===38)break;
    await new Promise(r=>setTimeout(r,20));
  }
  const selected=await call('geoda_lisa_map',{epoch,id:co.id,map:'significance',output:'rows',scope:'cores'});
  if(selected.matches!==38||state.selectedKeys.length!==38||selected.rows.some(r=>!r.selected||r.p>.04))throw Error(JSON.stringify([bounds,state.selectedKeys.length,selected.matches]));
  if(capture)await capture('fdr','[data-study=joinCo]');
  const sparse=await open('quantileLocal',['Shape_Area'],{quantiles:[{k:100,at:1,field:'AREA100'}]});
  if(sparse.summary.cuts.join()!=='570,0,0,0'||sparse.summary.sites!==6||sparse.summary.tested!==0)throw Error(JSON.stringify(sparse.summary.cuts));
  const note=await run(async()=>{
    const q=s=>document.querySelector('[data-study=quantileLocal] '+s);
    const wait=async f=>{for(let i=0;i<250;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
    for(const s of ['#lisa26-options','#lisa-filter-menu','#lisa26-inference']){await wait(()=>q(s));q(s).click()}
    await wait(()=>q('[data-no-joins]'));
    if(!q('#lisa46-ranked').disabled||+q('[data-bound=bonferroni]').textContent!==.00833333||+q('[data-bound=fdr]').textContent!==.05)throw Error('No joins');
    return q('[data-no-joins]').textContent;
  });
  if(!note.includes(menu?'没有可排序':'no pseudo p-values'))throw Error(note);
  if(capture)await capture('sparse','[data-no-joins]');
  await run(()=>document.querySelector('[data-study=quantileLocal] #lisa26-done').click());
  const filtered=(await call('geoda_view_update',{epoch,id:sparse.id,threshold:.025})).view;
  if(filtered.summary.significant!==0||(await map(sparse.id)).rows.some(r=>r.local!==0||r.p!=null||r.category!==0))throw Error('Zero joins');
  epoch=(await call('geoda_lisa_save',{epoch,id:sparse.id,indexField:'JC',neighborField:'NN',significanceField:'PP_VAL',indicatorFields:['AREA100']})).epoch;
  const table=await read(['ID','AREA100','JC','NN','PP_VAL']);
  const ids=table.filter(r=>r.values[1]===1).map(r=>r.values[0]).sort();
  if(ids.join()!=='20062,20157,20174,20303,20375,20389'||table.some(({values:[,,j,n,p]})=>j!==0||!n||p!==null))throw Error('Zero join export '+ids);
  return {sites:69,tested:61,selected:selected.matches,sparse:ids};
}
module.exports={sparseJoin};
