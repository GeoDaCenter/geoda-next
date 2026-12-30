async function correlationClock({call,toolbar,drive,menu,capture,save,reopen}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<420;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  const labels=['2000','2005','2010','2020'];
  await call('geoda_time_group',{epoch,name:'Housing',fields:['p_PHA00','','p_PHA10','p_PHA20'],labels});
  const kind='spatialCorrelogram';
  const open=async field=>(await call('geoda_view_open',{epoch,kind,fields:[field],intervals:15,cutoff:2.22995,sampleSize:4000,seed:77})).view;
  const base=await open('p_PHA00');
  const seek=async index=>(await call('geoda_time_seek',{epoch,index})).windows.find(w=>w.id===base.id);
  const bins=w=>JSON.stringify(w.summary.bins);
  const gap=await seek(1);
  if(gap.summary.missingPeriod!==1||bins(gap)!==bins(base))throw Error('Gap');
  const notice=await drive('study',async()=>{
    for(let i=0;i<150;i++){
      const el=document.querySelector('[data-study=spatialCorrelogram] [data-pair-gap]');
      if(el)return el.textContent;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error('No notice');
  },'correlationClock429');
  if(!notice.includes('2005 → Housing (2000)')||!notice.includes(menu?'本期无变量':'No variable for this period'))throw Error(notice);
  if(capture)await capture('gap','[data-pair-gap]');
  const mid=await seek(2),end=await seek(3);
  if(mid.fields[0]!=='p_PHA10'||end.fields[0]!=='p_PHA20'||mid.summary.missingPeriod!=null||
    bins(mid)===bins(base)||bins(mid)===bins(end)||end.options.seed!==77)throw Error('Refresh');
  const ref=await open('p_PHA20');
  const endpoints=id=>call('geoda_pair_rows',{epoch,id,bin:3,limit:20});
  const a=await endpoints(end.id),b=await endpoints(ref.id);
  if(bins(end)!==bins(ref)||a.total!==b.total||a.keys.join()!==b.keys.join())throw Error('Bins or linked rows');
  await call('geoda_view_close',{epoch,id:ref.id});
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  const restored=await wait(async()=> (await state()).windows.find(w=>w.kind===kind&&w.ready));
  if(bins(restored)!==bins(end)||restored.fields[0]!=='p_PHA20')throw Error('Restore');
  const back=(await call('geoda_time_seek',{epoch:(await state()).epoch,index:0})).windows.find(w=>w.kind===kind);
  if(bins(back)!==bins(base))throw Error('Rewind');
  return {notice,avg:[base,mid,end,back].map(w=>w.summary.bins[0].avg),endpoints:a.total,restored:restored.fields};
}
module.exports={correlationClock};
