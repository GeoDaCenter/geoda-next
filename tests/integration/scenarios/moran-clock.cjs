async function moranClock({call,toolbar,drive,menu,capture,save,reopen}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<420;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  const labels=['A','B','C','D'];
  for(const [name,fields] of [['Jobs',['','p_PJOB00','p_PJOB10','p_PJOB20']],['Housing',['p_PHA00','','p_PHA10','p_PHA20']],
    ['Events',['DIS00','','','DIS20']],['Base',['PTOT00','','PTOT10','PTOT20']]])
    await call('geoda_time_group',{epoch,name,fields,labels});
  const open=async(kind,fields,opts={})=>(await call('geoda_view_open',{epoch,kind,fields,...opts})).view;
  const uni=await open('moran',['p_PHA00'],{sync:true,permutations:99,seed:123456789});
  const diff=await open('moranDiff',['p_PHA20','p_PHA10']);
  const eb=await open('moranEB',['DIS00','PTOT00'],{sync:true,syncSecond:true});
  const bi=await open('moranBi',['p_PHA00','p_PJOB00'],{sync:true,syncSecond:true});
  const menuLabel=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=moranBi] '+s);
    const wait=async f=>{
      for(let i=0;i<240;i++){if(f())return;await new Promise(r=>setTimeout(r,25))}
      throw Error(String(f));
    };
    await wait(()=>q('[data-moran-i]'));
    q('[data-moran-edit]').click();
    await wait(()=>q('#moran24-variable-0')?.size===12);
    const a=q('#moran24-period-0'),b=q('#moran24-period-1');
    if(!a.options[1].disabled||!b.options[0].disabled||a.value!=='0'||b.value!=='1')throw Error('Missing periods');
    q('#moran23-cancel').click();
    await wait(()=>q('canvas'));
    q('canvas').dispatchEvent(new MouseEvent('contextmenu',{button:2,bubbles:true,cancelable:true}));
    const page=()=>q('[data-submenu="Time Variable Options"]');
    await wait(page);page().click();
    await wait(()=>q('[data-follow="1"]'));
    const label=q('[data-time-options]').innerText;
    if(!q('[data-follow="0"]').checked||!q('[data-follow="1"]').checked)throw Error('sync defaults');
    q('[data-moran-status]').dispatchEvent(new MouseEvent('pointerdown',{bubbles:true}));
    await wait(()=>q('#moran24-compare')?.matches(':enabled'));
    q('#moran24-compare').click();
    await wait(()=>q('#serial100-open'));
    q('#serial100-open').click();
    await wait(()=>q('#serial100-apply'));
    const dialog=q('.serial24').innerText;
    if(!dialog.includes('Housing (A)')||!dialog.includes('Jobs (B)')||q('[data-save100="3"]').value!=='W_SECOND')
      throw Error('Space-time comparison '+dialog.slice(0,90));
    return label+' '+dialog;
  },'moranClock424');
  if(!menuLabel.includes(menu?'时间播放器':'Time Player')||!menuLabel.includes(menu?'时空相关':'Space-time correlation')||!menuLabel.includes(menu?'保存到表格':'Save to Table'))throw Error(menuLabel);
  const seek=async index=>{
    const {windows}=await call('geoda_time_seek',{epoch,index});
    return [uni,bi,diff,eb].map(view=>windows.find(w=>w.ready&&w.id===view.id));
  };
  const [held,pair]=await seek(1);
  if(held.summary.i!==uni.summary.i||pair.fields.join()!==bi.fields.join()||
     pair.summary.missingPeriods[0]?.period!==1||held.summary.missingPeriods[0]?.slot!==0)throw Error('Missing B');
  if(capture)await capture('gap','[data-axis-gap]');
  const [,shift,fixed,events]=await seek(2);
  if(shift.fields.join()!=='p_PHA10,p_PJOB20'||fixed.summary.i!==diff.summary.i||events.fields.join()!==eb.fields.join()||
    events.summary.missingPeriods[0]?.period!==2)throw Error('Lags or differential '+shift.fields);
  const {view:pinned}=await call('geoda_view_update',{epoch,id:bi.id,syncSecond:false});
  if(pinned.options.syncSecond!==false)throw Error('Pin Y');
  const [latest,both,,rate]=await seek(3);
  if(latest.summary.random?.permutations!==99||latest.summary.random.seed!==123456789||latest.summary.axes[0]!=='Housing (D)'||
    +latest.summary.i.toFixed(3)!==.286||both.fields.join()!=='p_PHA20,p_PJOB20'||rate.fields.join()!=='DIS20,PTOT20'||
    Math.abs(rate.summary.i-.2680213881960578)>1e-11)throw Error('Recompute '+[latest.summary.i,both.fields,rate.summary.i,latest.summary.axes]);
  const ref=await open('moran',['p_PHA20'],{sync:false,permutations:99,seed:123456789});
  if(ref.summary.random.mean!==latest.summary.random.mean||ref.summary.random.p!==latest.summary.random.p)throw Error('Stale permutations');
  await call('geoda_view_close',{epoch,id:ref.id});
  const [,early]=await seek(0);
  if(early.fields.join()!=='p_PHA00,p_PJOB20')throw Error('Pin lost');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  const restored=await wait(async()=> (await state()).windows.find(w=>w.kind==='moranBi'&&w.ready));
  if(restored.options.syncSecond!==false||restored.fields.join()!==early.fields.join())throw Error('Restore');
  return {uni:latest.summary.i,p:latest.summary.random.p,eb:rate.summary.i,difference:fixed.summary.i,lag:shift.fields,restored:restored.fields};
}
module.exports={moranClock};
