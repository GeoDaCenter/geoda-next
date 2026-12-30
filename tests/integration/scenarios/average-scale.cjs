async function averageScale({call,toolbar,drive,menu,capture,save,reopen}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<420;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  const fields=['p_PHA00','p_PHA10','p_PHA20'],kind='averages',seriesName='p_PHA';
  await call('geoda_time_group',{epoch,name:seriesName,fields:[fields[0],'',...fields.slice(1)],labels:['2000','2005','2010','2020']});
  const {view}=await call('geoda_view_open',{epoch,kind,seriesName,fields});
  if(view.summary.omittedPeriods.join()!=='2005'||view.summary.periodLabels.join()!=='2000,2010,2020')throw Error('Gap');
  const manual=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=averages] '+s);
    const wait=async f=>{
      for(let i=0;i<210;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('[role=alert]')?.textContent);
    };
    const ticks=()=>Array.from(q('.av-graph').querySelectorAll('[data-average-tick]'),el=>el.textContent).join();
    const edit=async()=>{
      q('.av-graph svg').dispatchEvent(new MouseEvent('contextmenu',{button:2,bubbles:true,cancelable:true}));
      await wait(()=>q('[data-submenu="Axis Options"]'));
      q('[data-submenu="Axis Options"]').click();
      await wait(()=>q('[data-adjust-y]')?.offsetWidth);
    };
    const set=(el,v)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,String(v));el.dispatchEvent(new Event('input',{bubbles:true}))};
    await wait(()=>q('[data-average-tick]'));
    const lum=value=>{
      const [r,g,b]=value.match(/[\d.]+/g).slice(0,3).map(v=>+v/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
      return .2126*r+.7152*g+.0722*b;
    };
    const bg=lum(getComputedStyle(q('.avg20')).backgroundColor);
    for(const el of q('.av-graph').querySelectorAll('span')){
      const fg=lum(getComputedStyle(el).color);
      if((Math.max(bg,fg)+.05)/(Math.min(bg,fg)+.05)<4.5)throw Error('Contrast '+[bg,fg]);
    }
    if(ticks()!=='0,21,42,63,84')throw Error('Automatic '+ticks());
    if(q('[aria-label="Averages variable"] option[value=p_PHA10]'))throw Error('Duplicate group');
    await edit();
    if(!q('[data-adjust-y]').disabled)throw Error('Not disabled');
    q('[data-enable-y]').click();
    await wait(()=>q('[data-average-range]'));
    const [lo,hi]=q('[data-average-range]').querySelectorAll('input');
    if(lo.value!=='0'||hi.value!=='84')throw Error('Initial range');
    set(lo,90);
    await wait(()=>q('dialog button[type=submit]').disabled);
    set(lo,-5);set(hi,100);
    await wait(()=>!q('dialog button[type=submit]').disabled);
    q('dialog button[type=submit]').click();
    await wait(()=>!q('dialog'));
    await edit();q('[data-adjust-y]').click();
    await wait(()=>q('[data-average-range]'));
    if(q('dialog input').value!=='-5')throw Error('Input range');
    set(q('dialog input'),-40);
    q('dialog button[type=button]').click();
    await wait(()=>!q('dialog'));
    await edit();q('[data-precision-y]').click();
    await wait(()=>q('[name=fixedPoint]'));
    if(q('[name=digits]').value!=='2'||q('[name=fixedPoint]').checked)throw Error('Defaults');
    set(q('[name=digits]'),1);
    q('[name=fixedPoint]').click();q('dialog button[type=submit]').click();
    await wait(()=>ticks()==='-10.0,10.0,30.0,50.0,70.0,90.0');
    return ticks();
  },'averageScale430');
  if(capture)await capture('range','[data-average-tick]');
  const current=async()=> (await state()).windows.find(w=>w.kind===kind&&w.ready);
  await wait(async()=> (await current())?.summary.yAxis.labels.join()===manual);
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  const restored=await wait(current);
  if(restored.options.valueRange.join()!=='-5,100'||!restored.options.axisFixed||restored.summary.yAxis.labels.join()!==manual)throw Error('Restore');
  const auto=(await call('geoda_view_update',{epoch:(await state()).epoch,id:restored.id,valueRange:[],axisFixed:false})).view;
  if(auto.summary.yAxis.labels.join()!=='0,21,42,63,84')throw Error('Reset');
  return {manual,auto:auto.summary.yAxis.labels,omitted:auto.summary.omittedPeriods};
}
module.exports={averageScale};
