// ChicagoCCA, classic Map > Conditional Map, with the original three variables.
async function conditionalMap({call,drive,toolbar,menu,capture,save,reopen}){
  const wait=async f=>{
    for(let i=0;i<480;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  const state=()=>call('geoda_workspace_state',{});
  const current=async()=> (await state()).windows.find(w=>w.kind==='conditional'&&w.ready);
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Map','map-conditional');
  }else{
    await toolbar(()=>document.querySelector('[data-menu=Map]').click());
    await toolbar(()=>document.querySelector('[data-command=map-conditional]').click());
  }
  const labels=await drive('study',async()=>{
    const q=s=>document.querySelector('.m20 '+s);
    const wait=async f=>{
      for(let i=0;i<360;i++){if(f())return;await new Promise(r=>setTimeout(r,24))}
      throw Error(String(f)+' '+document.querySelector('.m20')?.innerText.slice(-310));
    };
    await wait(()=>q('[data-variables40][open]'));
    if(!q('[data-variable-ok]').disabled||q('[data-variable="0"]').value||q('[data-variable="1"]').value)
      throw Error('Expected empty conditions');
    for(const [i,v] of ['2000_POP','2010_POP','TOT_POP'].entries()){
      const el=q('[data-variable="'+i+'"]');
      el.value=v;
      el.dispatchEvent(new Event('change',{bubbles:true}));
    }
    await wait(()=>q('[data-variable-ok]:enabled'));
    q('[data-variable-ok]').click();
    await wait(()=>q('[data-horizontal]'));
    const read=()=>Array.from(document.querySelectorAll('[data-micromap] :is([data-horizontal],[data-vertical])'),e=>e.textContent).join();
    const initial=read();
    if(initial!=='22675,43557,21659.500,39693.500')throw Error(initial);
    async function precision(){
      q('[data-micromap]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,button:2,cancelable:true}));
      await wait(()=>q('.lisa-actions:not([hidden])'));
      q('[data-submenu=View]').click();
      await wait(()=>q('[data-precision=digits]'));
      q('[data-precision=digits]').click();
      await wait(()=>q('dialog [name=digits]'));
      if(q('[name=fixedPoint]').checked||q('[name=digits]').value!=='3')throw Error('Defaults');
      q('[name=digits]').value='1';q('[name=fixedPoint]').click();
    }
    await precision();q('dialog footer button[type=button]').click();
    await wait(()=>!q('dialog'));
    if(read()!==initial)throw Error('Close modified precision');
    await precision();q('dialog [type=submit]').click();
    await wait(()=>read()==='22675.0,43557.0,21659.5,39693.5');
    if(q('[data-vertical="2"]').getBoundingClientRect().y<q('[data-vertical="1"]').getBoundingClientRect().y)
      throw Error('Vertical order');
    return read();
  },'conditionalMap232');
  await wait(async()=>(await current())?.options.displayFixed);
  const {id,summary}=await current();
  const legend=summary.legend.map(c=>c.count);
  if(legend.join()!=='0,19,19,20,16,3'||summary.horizontalDividers.join()!=='22675,43557'||
    summary.verticalDividers.join()!=='21659.5,39693.5'||summary.counts.reduce((a,b)=>a+b,0)!==77)
    throw Error(JSON.stringify(summary));
  if(capture)await capture('conditional');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  await wait(current);
  const restored=await current();
  if(!restored.options.displayFixed||restored.options.digits!==1||restored.id===id||
     restored.summary.counts.join()!==summary.counts.join())throw Error('Restore');
  const {view}=await call('geoda_view_update',{epoch:(await state()).epoch,id:restored.id,
    hm:'inline',hCuts:[21999.25,45000.75],digits:2,vm:'none',fields:['2000_POP','TOT_POP']});
  if(view.summary.horizontalDividers.join()!=='21999.25,45000.75'||view.summary.verticalDividers!==null||
    view.summary.rows!==1)throw Error(JSON.stringify(view));
  return {labels,legend,counts:summary.counts,restored:true,custom:view.summary.horizontalDividers};
}
module.exports={conditionalMap};
