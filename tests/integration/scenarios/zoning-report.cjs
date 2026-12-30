async function zoningReport({call,toolbar,drive,menu,capture,exportFormat}){
  const wait=async f=>{
    for(let i=0;i<350;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,20))}
    throw Error(String(f));
  };
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const fields=['ALTID','ppov_10','ppov_20'],results=[];
  for(const kind of ['azp','maxp']){
    const {view}=await call('geoda_view_open',{epoch,kind,fields,weights:'queen',seed:123456789,zoningSearch:'azp',...(kind==='azp'?{numberOfRegions:4,starts:1}:{minRegionSize:100,constructionAttempts:99})});
    const {id,summary:s}=view;
    const read=(opts={})=>call('geoda_cluster_rows',{epoch,id,report:true,...opts});
    if(await read({category:1}).then(()=>true,()=>false))throw Error('Report with filter');
    const {text}=await read();
    const n=x=>String(+x.toPrecision(6));
    const azp=kind==='azp';
    const centers=azp?'1805.92,90.8537,88.1714,1625.49,70.4067,63.6279,255.452,74.0048,65.7452,437.765,84.5735,80.8471':
      '1538.94,90.9754,88.072,1990.41,88.2097,85.4035,1609.03,64.8983,56.6305,275.248,75.1673,67.9584';
    const sums=azp?'204.114,405.972,181.69,50.5671':'164.87,129.712,244.057,227.721';
    if(s.rawCenters.flat().map(n).join()!==centers||s.clusterWithin.map(n).join()!==sums||s.components.join()!=='1,1,1,1'||
       !text.includes(menu?'簇中心':'Cluster centers')||!text.includes(n(s.initialSS))||!text.includes(n(s.betweenRatio))||
       !text.includes(azp?'842.343':'766.361')||/undefined|NaN/.test(text))throw Error(text);
    if(azp?!text.includes('1179.43'):(!text.includes('\t99\n')||!text.includes('\t100\n')||Math.min(...s.counts)<100))throw Error(text);
    for(let i=0;i<4;i++){
      const row=['C'+(i+1),s.counts[i],...s.rawCenters[i].map(n)].join('\t');
      if(!text.includes(row)||(await call('geoda_cluster_rows',{epoch,id,category:i+1})).matches!==s.counts[i])throw Error(text);
    }
    const shown=await drive('study',async()=>{
      const q=s=>document.querySelector('.atool '+s);
      const wait=async f=>{for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
      await wait(()=>q('[data-partition-report] summary'));
      q('[data-partition-report] summary').click();
      const area=q('[data-partition-report] textarea');
      area.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
      await wait(()=>q('[data-select-report]'));
      q('[data-select-report]').click();
      await wait(()=>area.selectionEnd===area.value.length);
      area.scrollIntoView({block:'center'});
      return area.value;
    },'zoningReport461');
    if(shown!==text)throw Error('UI vs tool');
    if(capture)await capture(kind,'[data-partition-report]');
    const file=await exportFormat(kind+'-report.txt',wait,'report');
    if(new TextDecoder().decode(Uint8Array.from(atob(file),c=>c.charCodeAt(0)))!==text)throw Error('Export');
    results.push([kind,s.counts,s.initialSS,s.withinSS,s.betweenRatio]);
    await call('geoda_view_close',{epoch,id});
  }
  return results;
}
module.exports={zoningReport};
