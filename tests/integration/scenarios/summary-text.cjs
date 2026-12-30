async function summaryText({call,toolbar,drive,menu,capture,exportFormat}){
  const wait=async f=>{
    for(let i=0;i<350;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,20))}
    throw Error(String(f));
  };
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const fields=['ALTID','ppov_10','ppov_20'],results=[];
  for(const kind of ['pam','spectral']){
    const {view}=await call('geoda_view_open',{epoch,kind,fields,k:4,seed:123456789,...(kind==='pam'?{initialization:'lab',distance:'manhattan'}:{affinity:'knn',neighborCount:3,starts:150,maxIterations:300})});
    const {id,summary:s}=view;
    const read=(opts={})=>call('geoda_cluster_rows',{epoch,id,report:true,...opts});
    if(await read({category:1}).then(()=>true,()=>false))throw Error('Report with filter');
    const {text}=await read();
    const n=x=>String(+x.toPrecision(6));
    const d=s.distances;
    const centers=d?s.medoids.map(m=>m.coordinates):s.originalCenters;
    const sums=d?d.groupSS:s.groups,total=d?d.totalSS:s.total,within=d?d.withinSS:s.within,ratio=d?d.betweenRatio:s.ratio;
    if(!text.includes(menu?'簇中心':'Cluster centers')||!text.includes('ALTID\tppov_10\tppov_20')||
      /undefined|NaN/.test(text)||Math.abs(total-1707)>1e-7||!text.includes(n(within))||!text.includes(n(ratio))||
      Math.abs(sums.reduce((a,b)=>a+b)-within)>1e-7)throw Error(text);
    if(d&&(s.medoids.map(m=>m.row).join()!=='193,202,74,492'||n(within)!=='525.105'||n(d.ratio)!=='0.526917'||
      sums.map(n).join()!=='84.35,101.065,270.861,68.8295'))throw Error('Classic Oaxaca medoids '+text);
    const labels=(await call('geoda_cluster_rows',{epoch,id,limit:100})).rows;
    for(let offset=100;offset<570;offset+=100)labels.push(...(await call('geoda_cluster_rows',{epoch,id,limit:100,offset})).rows);
    for(let i=0;i<4;i++){
      const c='C'+(i+1);
      if(!text.includes([c,s.counts[i],...centers[i].map(n)].join('\t'))||!text.includes(c+'\t'+n(sums[i]))||
        labels.filter(x=>x.cluster===i+1).length!==s.counts[i])throw Error('Order '+text);
      if(d&&(!text.includes([c,n(d.groups[i]),n(d.groups[i]/s.counts[i])].join('\t'))||
        !text.includes([c,s.medoids[i].row,s.medoids[i].key].join('\t'))))throw Error('Distance '+text);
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
    },'summaryText456');
    if(shown!==text)throw Error('UI vs tool');
    if(capture)await capture(kind,'[data-partition-report]');
    const file=await exportFormat(kind+'-report.txt',wait,'report');
    if(new TextDecoder().decode(Uint8Array.from(atob(file),c=>c.charCodeAt(0)))!==text)throw Error('Export');
    results.push({kind,counts:s.counts,within,ratio,distance:d?.ratio,medoids:s.medoids?.map(m=>m.row),centers,sums});
    await call('geoda_view_close',{epoch,id});
  }
  classicOaxaca(results);
  return results;
}
function classicOaxaca(results){
  const [pam,spectral]=results;
  const numbers=x=>x.flat().map(v=>+v.toPrecision(6)).join();
  if(numbers(pam.centers)!=='1868,95.8,93.5,1597,84.8,77.9,1510,64.2,51.6,260,87.5,84.5'||
     numbers(spectral.centers)!=='1781.56,90.6132,87.5447,1363.69,60.9709,53.3394,427.28,82.8828,76.6333,78.375,42.8625,29.2375'||
     numbers(spectral.sums)!=='239.973,276.519,78.3913,2.3033'||
     numbers([pam.ratio,spectral.within,spectral.ratio])!=='0.692381,597.186,0.650155')
    throw Error('Classic Oaxaca centers and sums '+JSON.stringify(results));
}
module.exports={summaryText,classicOaxaca};
