async function repairReport({call,toolbar,menu,drive,exportFormat,capture}){
  const wait=async f=>{
    for(let i=0;i<400;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const fields=['ALTID','ppov_10','ppov_20'];
  const {view:{id,summary:s}}=await call('geoda_view_open',{epoch,kind:'scmeans',fields,k:4,weights:'queen',starts:150,maxIterations:1000,seed:1});
  const read=async()=> (await call('geoda_cluster_rows',{epoch,id,report:true})).text;
  const n=x=>String(+x.toPrecision(6)),rows=async()=> (await call('geoda_cluster_rows',{epoch,id,category:1})).matches;
  const after=await read();
  if(s.counts.join()!=='426,76,38,30'||s.components.join()!=='1,1,1,1'||n(s.ratio)!=='0.264628'||await rows()!==426||
    s.rawCenters.flat().map(n).join()!=='1471.24,84.8413,80.9026,1765.11,79.7882,73.0579,376.868,83.3053,77.4395,1587.63,47.07,37.1867'||
    s.clusterWithin.map(n).join()!=='1094.53,98.3345,32.0935,30.3269'||!after.includes('1255.28'))throw Error(after);
  const ui=await drive('study',async()=>{
    const q=s=>document.querySelector('.region21 '+s);
    const wait=async f=>{for(let i=0;i<400;i++){if(f())return;await new Promise(r=>setTimeout(r,25))}throw Error(String(f))};
    await wait(()=>q('[data-repair-text] summary'));
    q('[data-repair-text] summary').click();
    const area=q('[data-repair-text] textarea');
    area.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await wait(()=>q('[data-select-report]'));
    q('[data-select-report]').click();
    await wait(()=>area.selectionEnd===area.value.length);
    area.scrollIntoView({block:'center'});
    return area.value;
  },'repairReport459');
  if(ui!==after||!ui.includes(menu?'簇中心':'Cluster centers'))throw Error(ui);
  if(capture)await capture('repair','[data-repair-text]');
  const file=await exportFormat('scmeans-after.txt',wait,'report');
  if(new TextDecoder().decode(Uint8Array.from(atob(file),c=>c.charCodeAt(0)))!==ui)throw Error('TXT mismatch');
  await drive('study',()=>document.querySelector('.region21 [data-toggle-source]').click(),'repairReport459');
  const b=await wait(async()=>{
    const v=(await call('geoda_workspace_state',{})).windows.find(w=>w.id===id);
    return v?.options?.sourceClusters&&v.summary;
  });
  const before=await read();
  if(b.components.join()!=='13,18,10,12'||await rows()!==281||!before.includes('466.479')||
    !before.includes(n(b.rawCenters[0][0]))||before.includes('1255.28'))throw Error(before);
  return {before:b.counts,after:s.counts,ratios:[b.ratio,s.ratio]};
}
module.exports={repairReport};
