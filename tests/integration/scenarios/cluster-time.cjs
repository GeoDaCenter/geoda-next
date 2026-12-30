async function clusterTime({menu,call,toolbar,drive,capture,save,reopen}){
  const wait=async f=>{
    for(let i=0;i<400;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  const fields=['p_PJOB00','p_PJOB10','p_PJOB20'];
  await call('geoda_time_group',{epoch,name:'p_PJOB',fields,labels:['2000','2010','2020']});
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Clusters','kmeans');
  }else{
    await toolbar(()=>document.querySelector('[data-tool=clusters]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=kmeans]')));
    await toolbar(()=>document.querySelector('[data-command=kmeans]').click());
  }
  const bound=await drive('study',async()=>{
    const q=s=>document.querySelector('.gdn-models '+s);
    const wait=async f=>{
      for(let i=0;i<440;i++){if(f())return;await new Promise(r=>setTimeout(r,22))}
      throw Error(String(f)+' '+q('.md-report')?.innerText.slice(0,200));
    };
    const input=(el,v)=>{
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,v);
      el.dispatchEvent(new Event('input',{bubbles:true}));
    };
    await wait(()=>q('[value=p_PJOB20]'));
    const a=q('#model-x [value=p_PJOB00]');
    const c=q('#model-x [value=p_PJOB20]');
    a.click();
    c.dispatchEvent(new MouseEvent('click',{bubbles:true,shiftKey:true}));
    await wait(()=>q('.md-tags').textContent.includes('p_PJOB (2010)'));
    input(q('#model-k'),'2');
    input(q('[data-kmeans-setting=starts]'),'12');
    q('[aria-label="Minimum Bound"]').click();
    await wait(()=>q('[aria-label="Bound Variable"]'));
    const select=q('[aria-label="Bound Variable"]');
    if(select.checkValidity()||select.value)throw Error('Implicit bound');
    select.value='p_PJOB10';
    select.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>q('[data-kmeans-setting=bound]'));
    const floor=+q('[data-kmeans-setting=bound]').value;
    if(Math.abs(floor-2352.44)>.005||select.selectedOptions[0].text!=='p_PJOB (2010)')throw Error('2010 '+floor);
    q('#model-run').click();
    await wait(()=>q('[data-bound-sums]')?.textContent.includes('p_PJOB (2010)'));
    if(!q('.md-report').textContent.includes('p_PJOB (2000)'))throw Error('Missing labels');
    return floor;
  },'clusterTime417');
  if(capture)await capture('bound','[data-bound-sums]');
  const mean=await wait(async()=> (await state()).windows.find(w=>w.kind==='kmeans'&&w.ready));
  const median=(await call('geoda_view_open',{epoch,kind:'kmedians',fields,k:2,starts:12,
    boundField:'p_PJOB20',bound:2670.29})).view;
  const totals=[];
  for(const [i,w] of [mean,median].entries()){
    const {inputLabels,boundLabel,boundSums,counts}=w.summary;
    if(inputLabels.join()!=='p_PJOB (2000),p_PJOB (2010),p_PJOB (2020)'||boundLabel!==inputLabels[i+1]||
      !Number.isInteger(w.summary.bestSeed)||w.summary.accepted<1||w.summary.merges!==undefined||
      counts[0]+counts[1]!==570||boundSums?.length!==2||boundSums.some(x=>x<w.options.bound))throw Error(JSON.stringify(w.summary).slice(0,450));
    totals.push(boundSums.reduce((a,b)=>a+b,0));
    if(Math.abs(totals[i]/10-[bound,2670.29][i])>.005)throw Error('Totals '+totals);
  }
  const cleared=(await call('geoda_view_update',{epoch,id:median.id,boundField:''})).view;
  if(cleared.summary.boundLabel||cleared.options.bound!==0||cleared.summary.boundSums)throw Error('Stale bound');
  return {totals,means:mean.summary.counts,medians:median.summary.counts,labels:mean.summary.inputLabels};
}
module.exports={clusterTime};
