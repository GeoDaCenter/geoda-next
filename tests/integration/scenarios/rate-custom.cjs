async function rateCustom({call,toolbar,drive,menu,capture,save,reopen}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const wait=async f=>{
    for(let i=0;i<480;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,24))}
    throw Error(String(f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const fields=['pepov_10','ppov_10'];
  const open=opts=>call('geoda_view_open',{epoch,kind:'rate',fields,...opts});
  const {view}=await open({});
  const counts=w=>w.summary.legend.map(b=>b.count).join();
  const original=counts(view);
  const rows=async()=> (await call('geoda_analysis_rows',{epoch,id:view.id,limit:100})).rows;
  const before=await rows();
  await call('geoda_custom_breaks',{epoch,action:'create',field:fields[0],title:'Original394',
    breaks:[26.5,43.4,61.2],colors:['#ffffd4','#fed98e','#fe9929','#cc4c02']});
  const act=step=>drive('study',async step=>{
    const root=document.querySelector('[data-study=rate]'),q=s=>root.querySelector(s);
    const wait=async f=>{
      for(let i=0;i<400;i++){if(f())return;await new Promise(r=>setTimeout(r,25))}
      throw Error(String(f)+' '+root.innerText.slice(0,580)+' '+q('[role=alert]')?.textContent);
    };
    if(step.endsWith(':store')){
      q('#category-apply').click();
      await wait(()=>q('[data-rate-profile]')?.textContent.includes('Rates394'));
      return;
    }
    q('[data-rate-map]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await wait(()=>q('[data-rate-custom]'));
    q('[data-rate-types] summary').click();
    q('[data-rate-custom] summary').click();
    if(step.endsWith(':source')){
      await wait(()=>q('[data-rate-scheme=Original394]'));
      q('[data-rate-scheme=Original394]').click();
      await wait(()=>q('[data-rate-profile]')?.textContent.includes('Original394'));
      return;
    }
    const set=(s,value)=>{
      const e=q(s);
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e),'value').set.call(e,value);
      e.dispatchEvent(new Event('input',{bubbles:true}));
    };
    q('[data-rate-new-custom]').click();
    await wait(()=>q('.cat-prompt input'));
    const title=q('.cat-prompt input').value;
    if(!title.includes('pepov_10 / ppov_10'))throw Error(title);
    set('.cat-prompt input','Rates394');
    await new Promise(requestAnimationFrame);
    q('.cat-prompt .main-action').click();
    await wait(()=>q('#category-apply:enabled'));
    const initial=JSON.parse(q('.cat-bars').dataset.counts).join();
    if(!q('#category-variable').value.includes('pepov_10 / ppov_10'))throw Error('Wrong units');
    const cuts=[.25,.5,.75];
    for(let i=0;i<cuts.length;i++){
      set('#category-break-'+i,String(cuts[i]));
      await new Promise(requestAnimationFrame);
    }
    await wait(()=>q('#category-apply:enabled')&&cuts.every((c,i)=>+q('#category-break-'+i).title===c));
    return {initial,edited:JSON.parse(q('.cat-bars').dataset.counts).join(),title};
  },'rateCustom394:'+step);
  const ui=await act('editor');
  if(ui.initial!==original||ui.edited===original)throw Error(JSON.stringify({ui,original}));
  if(capture)await capture('rate','#category-apply');
  await act('store');
  const active=title=>wait(async()=>(await state()).windows.find(w=>w.id===view.id&&w.ready&&w.options?.definition?.title===title));
  if(counts(await active('Rates394'))!==ui.edited)throw Error('Editor diverged');
  await act('source');
  if(counts(await active('Original394'))!=='570,0,0,0')throw Error('Source breaks');
  const classification='custom:Rates394';
  const after=(await call('geoda_view_update',{epoch,id:view.id,classification})).view;
  if(counts(after)!==ui.edited||after.summary.breaks.join()!=='0.25,0.5,0.75')throw Error('Tool update');
  const values=await rows();
  if(before.some((r,i)=>r.value!==values[i].value))throw Error('Rates changed');
  for(const bad of [{classification:'custom:Unknown'},{classification,classes:3},{classification,kind:'risk'}]){
    let rejected=false;
    try{await open(bad)}catch{rejected=true}
    if(!rejected)throw Error('Expected invalid custom scheme');
  }
  const scaled=(await open({classification,rateScale:100})).view;
  if(counts(scaled)!=='0,0,0,570')throw Error('Wrong multiplier');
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
    return s.epoch!==epoch&&list.length===2&&list;
  });
  if(maps.some(w=>w.options.classification!==classification||counts(w)!==(w.options.scale===100?'0,0,0,570':ui.edited)))throw Error('Restore');
  return {...ui,original,scaled:counts(scaled),restored:maps.length};
}
module.exports={rateCustom};
