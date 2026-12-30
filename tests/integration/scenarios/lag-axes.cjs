async function lagAxes({menu,call,toolbar,drive,capture,save,reopen}){
  const wait=async f=>{
    for(let i=0;i<460;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error('lagAxes '+f);
  };
  const state=()=>call('geoda_workspace_state',{});
  const current=async()=> (await state()).windows.find(w=>w.kind==='SCATTER'&&w.ready);
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  const labels=['2000','2010','2020'];
  for(const name of ['p_P614NS','p_PJOB','p_PHA','p_CAR'])
    await call('geoda_time_group',{epoch,name,fields:labels.map(v=>name+v.slice(-2)),labels});
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  await toolbar(()=>document.querySelector('[data-tool=SCATTER]').click());
  const axes=await drive('study',async()=>{
    const q=s=>document.querySelector('.s19 '+s);
    const wait=async f=>{
      for(let i=0;i<360;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+document.querySelector('.s19')?.innerText.slice(-330));
    };
    const set=(s,v)=>{const el=q(s);el.value=v;el.dispatchEvent(new Event('change',{bubbles:true}))};
    await wait(()=>q('[data-picker-period="1"]'));
    for(const i of [0,1]){
      set('[data-picker-period="'+i+'"]',i+1);
      const name='p_PJOB'+(i+1)+'0',s='[data-variable="'+i+'"]';
      await wait(()=>q(s+' option[value='+name+']'));set(s,name);
    }
    await wait(()=>q('[data-variable-ok]:enabled'));q('[data-variable-ok]').click();
    await wait(()=>q('[data-regime=All]')?.cells[7].textContent==='0.600');
    const row=q('[data-regime=All]');
    const stats=[1,2,3,4,5,7,8,9].map(i=>+row.cells[i].textContent);
    if(stats.join()!=='570,0.249,22.083,1.853,11.917,0.6,0.044,13.707')throw Error('Fit '+stats);
    if(!q('h3').textContent.includes('p_PJOB (2010) × p_PJOB (2020)'))throw Error(q('h3').textContent);
    const limits=()=>JSON.parse(document.querySelector('.s19').dataset.timeLimits||'null');
    const before=limits();
    q('canvas').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,button:2,cancelable:true}));
    await wait(()=>q('.lisa-actions:not([hidden])'));
    if(!q('[data-submenu="Time Variable Options"]'))throw Error('Time menu');
    q('[data-submenu="Scale Options"]').click();await wait(()=>q('[data-back]'));
    q('[data-scale-axis=x]').click();await wait(()=>limits()?.[0]===null);
    if(limits()[1].join()!==before[1].join())throw Error('Y changed');
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    return {before,stats};
  },'lagAxes241');
  if(axes.before.flat().map(x=>x.toFixed(4)).join()!=='5.9950,83.6272,5.9950,73.5338')throw Error(JSON.stringify(axes));
  const w=await wait(async()=>{const v=await current();return v?.options.timeScaleX===false&&v});
  if(capture)await capture('lagged','.s19');
  const change=async o=>(await call('geoda_view_update',{epoch,id:w.id,...o})).view;
  const x=await change({timeScaleX:true,timeScaleY:false});
  if(!x.summary.timeLimits[0]||x.summary.timeLimits[1]!==null)throw Error('X only');
  const legacy=await change({timeScale:true});
  if(JSON.stringify(legacy.summary.timeLimits)!==JSON.stringify(axes.before))throw Error('Legacy scales');
  const seek=async(index,pair)=>{
    await call('geoda_time_seek',{epoch,index});
    return wait(async()=>{const v=await current();return v?.fields.join()===pair&&v});
  };
  await seek(0,'p_PJOB10,p_PJOB20');
  await seek(2,'p_PJOB10,p_PJOB20');
  const first=await seek(0,'p_PJOB00,p_PJOB10');
  if(first.summary.full.slope.value.toFixed(3)!=='0.288'||first.summary.full.r2.toFixed(3)!=='0.100')throw Error('First lag');
  await change({timeScaleY:false,fields:['p_PJOB10','p_PJOB00']});
  const reverse=await seek(2,'p_PJOB20,p_PJOB10');
  if(reverse.summary.timeLimits[1]!==null||reverse.summary.timeLimits[0][1].toFixed(3)!=='73.534')throw Error('Negative lag');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));

  const restored=await wait(current);
  if(restored.options.timeScaleY!==false||restored.fields.join()!==reverse.fields.join())throw Error(JSON.stringify(restored));
  return {axes,reverse:restored.summary.axisLabels};
}
module.exports={lagAxes};
