async function averagePeriods({menu,toolbar,call,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const labels=['2000','2010','2020'],fields=['p_PHA00','p_PHA10','p_PHA20'];
  await call('geoda_time_group',{epoch,name:'p_PHA',fields,labels});
  const {revision}=await call('geoda_workspace_state',{});
  const {view:{id}}=await call('geoda_view_open',{epoch,kind:'averages',fields,seriesName:'p_PHA',meanGroups:['all','all']});
  const chart=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=averages] '+s);
    const all=s=>Array.from(document.querySelectorAll('[data-study=averages] '+s));
    const by=k=>q('select[aria-label="'+k+'"]');
    for(let i=0;i<200&&!q('[data-mean-test]');i++)await new Promise(r=>setTimeout(r,20));
    const widths=all('[data-period-marker] rect').map(r=>r.width.baseVal.value);
    const ticks=all('[data-average-tick]').map(e=>e.textContent);
    const means=all('[data-average-mean]').map(e=>e.textContent);
    const lines=all('[data-mean=all] line');
    if(widths.join()!=='85,170'||ticks.join()!=='7,26,45,64,83'||means.join()!=='13.31,53.38'||
      lines.length!==2||lines.some(e=>!e.hasAttribute('stroke-dasharray'))||all('[data-period-marker] circle').length!==2||
      !by('Group 2').disabled||!by('Period 2').options[0].disabled||!by('Period 1').options[2].disabled)
      throw Error(JSON.stringify({widths,ticks,means}));
    all('.av-graph rect[fill=transparent]')[2].dispatchEvent(new MouseEvent('click',{bubbles:true}));
    await new Promise(r=>setTimeout(r,50));
    if(by('Period 1').value!=='0'||by('Period 2').value!=='1'||!q('[data-mean-test]'))throw Error('Lost period comparison');
    const difference=q('[data-mean-difference]').textContent;
    if(!difference.endsWith('(2000 − 2010) = -40.07'))throw Error(difference);
    return {means,ticks,widths,difference};
  },'averagePeriods472');
  if(capture)await capture('averages','[data-mean-test]');
  for(const periods of [[1,1],[2,0]]){
    let error='';
    try{await call('geoda_view_update',{epoch,id,periods})}catch(e){error=String(e)}
    if(!error.includes('Period 2'))throw Error('Invalid comparison '+error);
  }
  const {report:r,reportText}=await call('geoda_averages_panel',{epoch,id,revision,limit:1});
  const c=r.coefficients[1];
  if(!reportText.includes('T2000_2010')||r.n!==1140||r.df!==1138)throw Error(reportText);
  for(const [actual,expected,tolerance] of [[c.estimate,40.0729,.00005],[c.se,1.12976,.000005],[c.t,35.4703,.00005],
    [r.f,1258.14,.005],[r.logLikelihood,-4977.59,.005],[r.aic,9959.18,.005],[r.schwarz,9969.26,.005],[r.sse,413960,.5]])
    if(!(Math.abs(actual-expected)<=tolerance))throw Error(actual+' vs '+expected);
  return {chart,rows:r.n,coefficient:c.estimate,f:r.f};
}
module.exports={averagePeriods};
