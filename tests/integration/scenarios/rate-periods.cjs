async function ratePeriods({call,toolbar,drive,menu,capture,save,reopen}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  for(const name of ['p_PHA','p_PJOB']){
    await call('geoda_time_group',{epoch,name,fields:['',name+'00',name+'10',name+'20'],labels:['1990','2000','2010','2020']});
  }
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const wait=async f=>{
    for(let i=0;i<480;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,24))}
    throw Error(String(f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const fields=['p_PHA10','p_PJOB20'],labels=['p_PHA (2010)','p_PJOB (2020)'];
  const {view}=await call('geoda_view_open',{epoch,kind:'rate',fields:['p_PHA00','p_PJOB00']});
  const action=step=>drive('study',async step=>{
    const q=s=>document.querySelector('[data-study=rate] '+s);
    async function wait(f){
      for(let i=0;i<400;i++){if(f())return;await new Promise(r=>setTimeout(r,25))}
      throw Error(String(f)+' '+q('.atool')?.innerText.slice(-320));
    }
    const select=(s,v)=>{const el=q(s);el.value=v;el.dispatchEvent(new Event('change',{bubbles:true}))};
    if(step.endsWith(':open')){
      await wait(()=>q('[data-rate-map]'));
      q('[data-rate-map]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
      await wait(()=>q('[data-rate-method=rate]'));
      q('[data-rate-method=rate]').click();
      await wait(()=>q('#revise-time-0'));
      if(!q('#revise-time-0').options[0].disabled||q('#revise-time-1').value!=='1')throw Error('Gap or base period');
      select('#revise-time-0','2');
      await wait(()=>q('#revise-field-0').selectedOptions[0]?.textContent==='p_PHA (2010)');
      if(q('#revise-time-1').value!=='1')throw Error('Coupled periods');
      select('#revise-time-1','3');
      await wait(()=>q('#revise-field-1').selectedOptions[0]?.textContent==='p_PJOB (2020)');
      return q('#revise-time-1').getAttribute('aria-label');
    }
    q('[data-rate-revise] [type=submit]').click();
    await wait(()=>!q('[data-rate-revise]')&&q('[data-rate-title]')?.textContent.includes('(2020)'));
    return q('[data-rate-title]').textContent;
  },'ratePeriods440:'+step);
  const label=await action('open');
  if(capture)await capture('rate-periods','#revise-time-1');
  const title=await action('apply');
  const check=map=>{
    const counts=map.summary.legend.map(g=>g.count);
    if(map.fields.join()!==fields.join()||map.summary.inputLabels?.join()!==labels.join()||counts.join()!=='142,143,143,142')
      throw Error(JSON.stringify([map.fields,map.summary.inputLabels,counts]));
    return counts;
  };
  const current=await wait(async()=>(await state()).windows.find(w=>w.id===view.id&&w.fields.join()===fields.join()&&w.ready));
  const counts=check(current);
  let n=0;
  for(let offset=0;offset<570;offset+=100){
    const raw=await call('geoda_table_read',{epoch,fields,offset,limit:100});
    const rates=await call('geoda_analysis_rows',{epoch,id:view.id,offset,limit:100});
    for(const [i,{key,value}] of rates.rows.entries()){
      const {key:id,values:[x,y]}=raw.rows[i];
      if(key!==id||!Number.isFinite(value)||Math.abs(value-x/y)>1e-10)throw Error(JSON.stringify({key,id,value,x,y}));
      n++;
    }
  }
  if(n!==570)throw Error(String(n));
  await save(wait);
  await toolbar(()=>{
    document.querySelector('[data-tool=CLOSE]').click();
    document.querySelector('.close-workspace [value=close]').click();
  });
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  const maps=await wait(async()=>{
    const s=await state(),list=s.windows.filter(w=>w.kind==='rate'&&w.ready);
    return s.epoch!==epoch&&list.length===1&&list;
  });
  check(maps[0]);
  return {label,title,counts,n};
}
module.exports={ratePeriods};
