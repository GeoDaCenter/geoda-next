async function partitionReport({call,toolbar,drive,menu,capture,exportFormat}){
  const wait=async f=>{
    for(let i=0;i<350;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,20))}
    throw Error(String(f));
  };
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const fields=['ALTID','ppov_10','ppov_20'],results=[];
  for(const kind of ['kmeans','kmedians']){
    const {view}=await call('geoda_view_open',{epoch,kind,fields,k:4,seed:1,starts:150,maxIterations:1000});
    const {id,summary:s}=view;
    const read=(opts={})=>call('geoda_cluster_rows',{epoch,id,report:true,...opts});
    if(await read({category:1}).then(()=>true,()=>false))throw Error('Report with filter');
    const {text}=await read();
    const n=x=>String(+x.toPrecision(6));
    const center=(i,g)=>['C'+g,s.counts[i],...s.centers[i].map(n)].join('\t');
    if(!text.includes(menu?'簇中心':'Cluster centers')||!text.includes('ALTID\tppov_10\tppov_20')||
      /undefined|NaN/.test(text)||Math.abs(s.total-1707)>1e-7||!text.includes(n(s.within))||!text.includes(n(s.ratio)))throw Error(text);
    const d=s.distances;
    for(let i=0;i<4;i++){
      if(!text.includes(center(i,i+1))||!text.includes('C'+(i+1)+'\t'+n(s.groups[i])))throw Error('Order '+text);
      if(kind==='kmedians'&&!text.includes(['C'+(i+1),n(d.groups[i]),n(d.groups[i]/s.counts[i])].join('\t')))throw Error('Distance '+text);
    }
    const shown=await drive('study',async()=>{
      const q=s=>document.querySelector('.gdn-models '+s);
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
    },'partitionReport455');
    if(shown!==text)throw Error('UI vs tool');
    if(capture)await capture(kind,'[data-partition-report]');
    const file=await exportFormat(kind+'-report.txt',wait,'report');
    if(new TextDecoder().decode(Uint8Array.from(atob(file),c=>c.charCodeAt(0)))!==text)throw Error('Export');
    await drive('study',()=>{
      document.querySelector('.gdn-models [data-label="1"]').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',altKey:true,bubbles:true}));
    },'partitionReport455');
    await wait(async()=> (await read()).text.includes(center(1,1)));
    const labels=await call('geoda_cluster_rows',{epoch,id,category:1});
    if(labels.matches!==s.counts[1])throw Error('Rows vs summary');
    results.push({kind,counts:s.counts,within:s.within,ratio:s.ratio,distance:d?.ratio,centers:s.centers});
    await call('geoda_view_close',{epoch,id});
  }
  compareClassicPartition(results);
  return results;
}
// Oaxaca, four clusters, Z, 150 starts. Six significant digits from
// the two running classic Summary tabs, before reordering the legend.
function compareClassicPartition(results){
  const [mean,median]=results;
  const round=v=>+v.toPrecision(6);
  for(const [fit,within,ratio,centers] of [
    [mean,466.479,.726726,[[1811.78,92.0011,90.0018],[1680.5,75.7732,67.7409],
      [358.069,82.697,76.8525],[1051.59,48.4607,39.6639]]],
    [median,505.636,.703787,[[1851.5,94.65,93.2],[1647.5,83.7,77.05],[1541.5,58.25,49.05],[262,84.55,77.65]]]
  ]){
    if(round(fit.within)!==within||round(fit.ratio)!==ratio||
       JSON.stringify(fit.centers.map(row=>row.map(round)))!==JSON.stringify(centers))throw Error('Classic '+fit.kind);
  }
  if(round(median.distance)!==.524623)throw Error('Classic Manhattan distance');
}
module.exports={partitionReport,compareClassicPartition};
