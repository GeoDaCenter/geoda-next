async function treeText({call,toolbar,drive,menu,capture,exportFormat}){
  const wait=async f=>{
    for(let i=0;i<350;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,20))}
    throw Error(String(f));
  };
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const fields=['ALTID','ppov_10','ppov_20'];
  const {view:{id,summary:before}}=await call('geoda_view_open',{epoch,kind:'ward',fields,k:4,order:'size',legacy_ward:true});
  const read=async()=> (await call('geoda_cluster_rows',{epoch,id,report:true})).text;
  const n=x=>String(+x.toPrecision(6)),initial=await read();
  if(before.k!==4||!initial.includes(n(before.within)))throw Error(initial);
  const shown=await drive('study',async()=>{
    const q=s=>document.querySelector('.gdn-models '+s);
    const wait=async f=>{for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
    await wait(()=>q('[data-cut="4"]'));
    for(let k=5;k<=7;k++){
      q('[data-cut]').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));
      await wait(()=>+q('[data-cut]').dataset.cut===k);
    }
    if(q('[data-partition-report]'))throw Error('Report leaked into tree');
    q('[data-hierarchy-tab=summary]').click();
    await wait(()=>q('[data-partition-report] summary'));
    q('[data-partition-report] summary').click();
    const area=q('[data-partition-report] textarea');
    area.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await wait(()=>q('[data-select-report]'));
    q('[data-select-report]').click();
    await wait(()=>area.selectionEnd===area.value.length);
    area.scrollIntoView({block:'center'});
    return area.value;
  },'treeText457');
  const s=await wait(async()=>{
    const v=(await call('geoda_workspace_state',{})).windows.find(w=>w.id===id);
    return v?.summary?.k===7&&v.summary;
  });
  if(shown!==await read()||shown.includes(n(before.within))||!shown.includes(menu?'簇中心':'Cluster centers')||
    !shown.includes(n(s.within))||!shown.includes(n(s.ratio)))throw Error(shown);
  for(let i=0;i<7;i++){
    const c='C'+(i+1),group=await call('geoda_cluster_rows',{epoch,id,category:i+1});
    if(!shown.includes([c,s.counts[i],...s.centers[i].map(n)].join('\t'))||
       !shown.includes(c+'\t'+n(s.groups[i]))||group.matches!==s.counts[i])throw Error('Order '+shown);
  }
  if(capture)await capture('tree-summary','[data-partition-report]');
  const file=await exportFormat('ward-report.txt',wait,'report');
  if(new TextDecoder().decode(Uint8Array.from(atob(file),c=>c.charCodeAt(0)))!==shown)throw Error('TXT mismatch');
  classicWard(s);
  return {before:before.within,within:s.within,ratio:s.ratio,counts:s.counts,centers:s.centers,groups:s.groups};
}
function classicWard({centers,groups,within,ratio}){
  const numbers=x=>x.flat().map(v=>+v.toPrecision(6)).join();
  if(numbers(centers)!=='1762.05,83.0058,78.0591,2000.3,94.5849,93.3101,1250.01,92.4098,90.6415,1654.25,69.08,58.7418,300.708,87.9979,83.3583,177.702,68.8511,59.6596,1270.62,44.82,35.8978'||
    numbers(groups)!=='96.3748,31.6316,25.3571,27.385,15.5141,28.2555,73.8501'||
    numbers([within,ratio])!=='298.368,0.825209')throw Error('Ward, seven clusters, Oaxaca');
}
module.exports={treeText,classicWard};
