async function textBars({menu,call,toolbar,drive,capture,save,reopen}){
  const wait=async f=>{
    for(let i=0;i<400;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error('text histogram '+f);
  };
  const state=()=>call('geoda_workspace_state',{});
  const current=async()=> (await state()).windows.find(w=>w.kind==='HISTOGRAM'&&w.ready);
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  await toolbar(()=>document.querySelector('[data-tool=HISTOGRAM]').click());
  const hover=await drive('study',async()=>{
    const q=s=>document.querySelector('.d19 '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+document.querySelector('.d19')?.innerText.slice(-300));
    };
    await wait(()=>q('.d19-modal select option[value=district]'));
    q('.d19-modal select').value='district';
    q('.d19-modal button[type=submit]').click();
    await wait(()=>q('canvas')?.dataset.visible==='77');
    if(!q('[data-choose-intervals]:disabled')||!q('[data-show-stats]:disabled')||q('[data-hist-custom]'))throw Error('Text settings');
    const c=q('canvas'),b=c.getBoundingClientRect();
    const dispatch=type=>c.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:239,button:0,
      clientX:b.left+63+(b.width-87)*2.5/9,clientY:b.top+b.height/2}));
    dispatch('pointermove');await wait(()=>q('.xp-caption').textContent.includes('West Side'));
    dispatch('pointerdown');dispatch('pointerup');await wait(()=>c.dataset.selected==='9');
    return q('.xp-caption').textContent;
  },'textBars239');
  const order=['Central','Far North','West Side','North Side','South Side','Far South Side','Northwest Side','Southwest Side','Far Southwest Side'];
  const counts=[3,12,9,5,12,12,6,12,6];
  const check=v=>{
    const b=v.summary.bins;
    if(!v.summary.text||'mean' in v.summary||v.options.showStats||v.options.method!=='unique'||
      b.map(x=>x.label).join()!==order.join()||b.map(x=>x.count).join()!==counts.join())throw Error(JSON.stringify(v));
  };
  const w=await wait(current);check(w);
  if(capture)await capture('district-histogram','.d19[data-explore=HISTOGRAM]');
  const {rows}=await call('geoda_analysis_rows',{epoch,id:w.id});
  const source=await call('geoda_table_read',{epoch,fields:['district'],limit:77});
  if(rows.length!==77||source.rows.length!==77||rows.some(({category,value},i)=>order[category-1]!==value||value!==source.rows[i].values[0]))throw Error('Slot order');
  const selected=await call('geoda_class_select',{epoch,id:w.id,mode:'shiftClick',revision:(await state()).revision,categories:[1]});
  if(selected.selectedCount!==12)throw Error('Link');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));

  const restored=await wait(current);check(restored);
  const next=await state();
  if(next.selectedCount!==12||restored.id===w.id)throw Error('Restore');
  for(const patch of [{showStats:true},{intervals:4},{histogramMethod:'histogram'},{fields:['not_a_column']}]){
    let rejected=false;
    try{await call('geoda_view_update',{epoch:next.epoch,id:restored.id,...patch})}catch{rejected=true}
    if(!rejected)throw Error('Accepted invalid input');
  }
  const {view}=await call('geoda_view_open',{epoch:next.epoch,kind:'HISTOGRAM',fields:['community']});
  if(view.summary.bins.length!==77||view.summary.bins.some(b=>b.count!==1))throw Error('Community');
  return {hover,counts,restored:next.selectedCount};
}
module.exports={textBars};
