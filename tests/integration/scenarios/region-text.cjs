async function regionText({call,toolbar,menu,drive,exportFormat,capture}){
  const wait=async f=>{
    for(let i=0;i<400;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const fields=['ALTID','ppov_10','ppov_20'],out=[];
  const n=x=>String(+x.toPrecision(6));
  const classic={
    schc:['1725.76,87.9566,85.0247,311.85,76.9257,70.1,1573.86,54.2449,44.0306,1953.54,71.7821,60.25','441.437,266.841,69.2354,19.3656','796.879'],
    skater:['1630.62,85.6169,81.774,425.152,81.3717,74.887,70.0938,64.5531,54.0688,1590,47.34,37.3533','822.557,67.5911,70.6448,31.6528','992.445'],
    redcap:['1725.76,87.9566,85.0247,317.289,76.9246,69.8947,1587.23,53.775,43.975,1953.54,71.7821,60.25','441.437,269.299,66.0916,19.3656','796.193']
  };
  for(const [kind,[centers,groups,within]] of Object.entries(classic)){
    const schc=kind==='schc';
    const {view:{id}}=await call('geoda_view_open',{epoch,kind,fields,k:schc?3:4,weights:'queen',regionPage:schc?'tree':'summary'});
    const ui=await drive('study',async()=>{
      const q=s=>document.querySelector('.region21 '+s);
      const wait=async f=>{for(let i=0;i<400;i++){if(f())return;await new Promise(r=>setTimeout(r,25))}throw Error(String(f))};
      await wait(()=>q('[data-region-tab=summary]'));
      if(q('[data-region-tab=tree]')){
        await wait(()=>q('[data-cut="3"]'));
        if(q('[data-region-text]'))throw Error('Tree pane');
        q('[data-cut]').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));
        await wait(()=>q('[data-cut="4"]'));
        q('[data-region-tab=summary]').click();
      }
      await wait(()=>q('[data-region-text] summary'));
      q('[data-region-text] summary').click();
      const area=q('[data-region-text] textarea');
      area.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
      await wait(()=>q('[data-select-report]'));
      q('[data-select-report]').click();
      await wait(()=>area.selectionEnd===area.value.length);
      area.scrollIntoView({block:'center'});
      return area.value;
    },'regionText460');
    const s=await wait(async()=>{
      const v=(await call('geoda_workspace_state',{})).windows.find(w=>w.id===id);
      return v?.summary?.k===4&&v.summary;
    });
    const {text}=await call('geoda_cluster_rows',{epoch,id,report:true});
    if(s.rawCenters.flat().map(n).join()!==centers||s.clusterWithin.map(n).join()!==groups||
      !text.includes(within)||!text.includes(menu?'簇中心':'Cluster centers')||text!==ui||
      s.components.join()!=='1,1,1,1'||s.counts.reduce((a,b)=>a+b)!==570)throw Error(kind+' '+text);
    for(let i=0;i<4;i++){
      if(!text.includes(['C'+(i+1),s.counts[i],...s.rawCenters[i].map(n)].join('\t')))throw Error(text);
    }
    if(capture)await capture(kind,'[data-region-text]');
    const file=await exportFormat(kind+'-report.txt',wait,'report');
    if(new TextDecoder().decode(Uint8Array.from(atob(file),c=>c.charCodeAt(0)))!==ui)throw Error('TXT mismatch');
    out.push([kind,s.counts,s.ratio]);
    await call('geoda_view_close',{epoch,id});
  }
  return out;
}
module.exports={regionText};
