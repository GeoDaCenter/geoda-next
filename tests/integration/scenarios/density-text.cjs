async function densityText({call,toolbar,menu,drive,exportFormat,capture}){
  const wait=async f=>{
    for(let i=0;i<420;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const fields=['ALTID','ppov_10','ppov_20'],out=[];
  const n=x=>String(+x.toPrecision(6));
  for(const hdb of [false,true]){
    const kind=hdb?'hdbscan30':'dbscan30';
    const {view:{id,summary:s}}=await call('geoda_view_open',{epoch,kind,fields,panel:'summary',transform:'zscore',
      ...(hdb?{minPts:10,minSize:10,tieOrder:'current'}:{radius:0.5,minPts:4})});
    const read=async(all=false)=>(await call('geoda_cluster_rows',{epoch,id,report:true,all})).text;
    async function check(v,count,total,centers){
      const text=await read();
      const unassigned=(await call('geoda_cluster_rows',{epoch,id,category:0})).matches;
      if(v.noise!==count||unassigned!==count||n(v.totalSS)!==total||v.originalCenters.flat().map(n).join()!==centers||
          !text.includes(menu?'簇中心':'Cluster centers')||!text.includes(total)||!text.includes(n(v.withinSS))||
          v.counts.reduce((a,b)=>a+b,count)!==570||!text.includes('ALTID\tppov_10\tppov_20'))throw Error(text+' noise '+unassigned);
      v.originalCenters.forEach((row,i)=>{
        if(!text.includes(['C'+(i+1),v.counts[i],...row.map(n)].join('\t'))||!text.includes('C'+(i+1)+'\t'+n(v.groupSS[i])))throw Error(text);
      });
      out.push([count,total,n(v.withinSS),n(v.fit),v.counts]);
      return text;
    }
    const first=hdb?await check(s,151,'702.714','1738.8,88.7944,85.4345,124.233,70.0667,61.2833,307.6,89.5367,86.2267'):
      await check(s,17,'1559.58','1451.66,82.8335,78.034');
    if(hdb&&(s.tieOrder!=='current'||s.tiedEdges!==35||!first.includes('\t35\n')||n(s.fit)!=='0.493143'))throw Error(first);
    const shown=await drive('study',async()=>{
      const q=s=>document.querySelector('.region21 '+s);
      const wait=async f=>{for(let i=0;i<420;i++){if(f())return;await new Promise(r=>setTimeout(r,25))}throw Error(String(f)+' '+q('article')?.innerText.slice(0,260))};
      await wait(()=>q('[data-db-report]')?.open);
      const table=()=>+q('[data-db-report] tbody td:nth-child(3)').textContent.replaceAll(',','');
      if(Math.abs(table()-(q('[data-db-method=star]')?1451.66:1738.8))>.05||!table())throw Error('Table should use raw units '+table());
      if(q('[data-db-method=star]')){
        q('[data-db-method=star]').click();
        await wait(()=>q('[data-db-method=star]').checked&&!q('[data-db-report]'));
        q('form button[type=submit]').click();
        await wait(()=>q('[data-db-tab=summary]'));
        q('[data-db-tab=summary]').click();
        await wait(()=>q('[data-db-report]')?.open);
      }
      const history=q('[data-density-text]');
      history.querySelector('summary').click();
      const area=history.querySelector('textarea');
      area.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
      await wait(()=>q('[data-select-report]'));
      q('[data-select-report]').click();
      await wait(()=>area.selectionEnd===area.value.length);
      area.scrollIntoView({block:'center'});
      return area.value;
    },'densityText458');
    let expected=first;
    if(!hdb){
      const star=await wait(async()=>{
        const current=(await call('geoda_workspace_state',{})).windows.find(w=>w.id===id);
        return current?.summary?.reportCount===2&&current.summary;
      });
      expected=await check(star,32,'1417.83','1466.33,83.4851,78.7972')+'\n------\n'+first;
    }
    if(shown!==expected||shown!==await read(true))throw Error('History '+shown);
    if(capture)await capture(kind,'[data-density-text]');
    const file=await exportFormat((hdb?'hdbscan':'star')+'-summary.txt',wait,'report');
    if(new TextDecoder().decode(Uint8Array.from(atob(file),c=>c.charCodeAt(0)))!==shown)throw Error('TXT mismatch');
    if(hdb){
      const legacy=(await call('geoda_view_update',{epoch,id,tieOrder:'classic'})).view.summary;
      if(legacy.tiedEdges!==35||legacy.noise!==152||legacy.counts.join()!=='359,30,29'||
        n(legacy.fit)!=='0.491427'||!(await read()).includes('152'))throw Error('Earlier macOS tie order');
    }
    await call('geoda_view_close',{epoch,id});
  }
  return out;
}
module.exports={densityText};
