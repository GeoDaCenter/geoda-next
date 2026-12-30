async function lisaIsolates({call,toolbar,menu,drive}){
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ItalyBanks');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const weights='ItalyBands522';
  await call('geoda_weights',{epoch,name:weights,action:'create',kind:'band',idField:'idd',fields:['COORD_X','COORD_Y'],threshold:50000});
  const {view}=await call('geoda_view_open',{epoch,kind:'lisa26',weights,fields:['XKM'],cluster:true,
    significance:true,scatter:true,permutations:999,ranges:6,seed:123456789});
  const id=view.id;
  let cluster,significance,plot;
  for(let i=0;i<350;i++){
    const {windows}=await call('geoda_workspace_state',{});
    cluster=windows.find(w=>w.id===id&&w.ready)?.summary;
    significance=windows.find(w=>w.sourceId===id&&w.role==='significance'&&w.ready);
    plot=windows.find(w=>w.sourceId===id&&w.role==='localScatter'&&w.ready)?.summary;
    if(cluster&&significance&&plot)break;
    await new Promise(r=>setTimeout(r,30));
  }
  if(cluster?.tested!==255||cluster.neighborless!==6||significance?.summary.neighborless!==6||
    plot?.isolates!==6||plot.n!==255||plot.i.toFixed(3)!=='0.989')
    throw Error(JSON.stringify([cluster,significance?.summary,plot]));
  const status=await drive('study',()=>document.querySelector('[data-lisa-neighborless="6"]').textContent,'lisaIsolates522');
  if(!status.includes(menu?'没有邻居':'without neighbors'))throw Error(status);
  const rows=[],ids=[];
  for(let page=0;page<3;page++){
    rows.push(...(await call('geoda_lisa_map',{epoch,id,map:'cluster',output:'rows',page})).rows);
    ids.push(...(await call('geoda_table_read',{epoch,fields:['idd'],offset:100*page,limit:100})).rows);
  }
  const islands=rows.filter(r=>r.category===-1);
  const other=await call('geoda_lisa_map',{epoch,id:significance.id,map:'significance',output:'rows',category:-1});
  if(rows.length!==261||islands.length!==6||islands.some(r=>r.local!==null||r.p!==null)||
    islands.map(r=>ids.find(a=>a.key===r.key).values[0]).sort().join()!=='214,250,269,287,302,413'||
    islands.map(r=>r.key).join()!==other.rows.map(r=>r.key).join())throw Error(JSON.stringify(islands));
  const fields=['LISA_I','LISA_CL','LISA_P'];
  epoch=(await call('geoda_lisa_save',{epoch,id,indexField:fields[0],clusterField:fields[1],significanceField:fields[2]})).epoch;
  for(let offset=0;offset<261;offset+=100){
    const table=await call('geoda_table_read',{epoch,fields,offset,limit:100});
    if(table.rows.length!==Math.min(100,261-offset)||table.rows.some(({key,values},j)=>{
      const r=rows[offset+j];
      return r.key!==key||(r.category<0?values.some(x=>x!==null):
        values.some(x=>!Number.isFinite(x))||values[1]!==r.category||Math.abs(values[0]-r.local)>1e-12||Math.abs(values[2]-r.p)>1e-12);
    }))throw Error('Saved rows '+offset);
  }
  const {counts,cuts}=cluster;
  if(counts.join()!=='100,50,105,0,0'||cuts.join()!=='100,20,29,106'||cuts.join()!==significance.summary.cuts.join())
    throw Error('Classic frequencies '+JSON.stringify({counts,cuts}));
  return {status,counts,cuts,rows:rows.length,i:plot.i};
}
module.exports={lisaIsolates};
