async function conditionalBins({call,toolbar,menu,drive,capture}){
  const start=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>{localStorage.setItem('geoda-next.language','zh');window.dispatchEvent(new Event('geoda-next.language'))});
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<400;i++){
      const r=await f();if(r)return r;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error(String(f));
  };
  const epoch=start;
  const {view:parent}=await call('geoda_view_open',{epoch,kind:'lisa26',fields:['p_PHA10'],cluster:true,significance:false,
    conditionalWindow:true,horizontalField:'p_PIND10'});
  const {id}=await wait(async()=>(await state()).windows.find(w=>w.sourceId===parent.id&&w.role==='conditionalLisa'&&w.ready));
  const title=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-conditional-lisa] '+s);
    const wait=async f=>{for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f)+' '+q('[role=alert]')?.textContent)};
    const click=async s=>{await wait(()=>q(s));q(s).click()};
    const breaks=()=>[...document.querySelectorAll('[data-conditional-lisa] [data-axis-break]')].map(el=>el.textContent).join();
    if(breaks()!=='7.448,63.412')throw Error('Initial precision '+breaks());
    q('.lisa-facets').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,clientX:200,clientY:100,cancelable:true}));
    await wait(()=>q('[data-submenu=h]'));
    if(!q('[data-submenu=v]').disabled)throw Error('Y enabled');
    const title=q('[data-submenu=h]').textContent;
    await click('[data-submenu=h]');await click('[data-break-method=geojenks]');
    await wait(()=>q('[data-bin-count="10"]'));
    await click('[data-bin-count="2"]');await wait(()=>breaks()==='47.181');
    await click('[data-lisa-bin="1"]');await wait(()=>q('[data-lisa-bin="1"]').dataset.selected==='230');
    await click('[data-lisa-trigger]');await click('[data-submenu=view]');await click('[data-display-precision]');
    await wait(()=>q('[data-lisa-digits]'));
    const input=q('[data-lisa-digits]');
    if(input.value!=='3')throw Error('Default digits');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'2');
    input.dispatchEvent(new Event('input',{bubbles:true}));
    await click('button[type=submit]');await wait(()=>breaks()==='47.18');
    return title;
  },'conditionalBins302');
  if(title!==(menu?'横向分组断点':'Horizontal Bins Breaks'))throw Error(title);
  if(capture)await capture('bins','[data-conditional-lisa]');
  const read=await call('geoda_lisa_map',{epoch,id,map:'cluster',output:'rows',cell:1});
  if(read.matches!==230||read.rows.some(r=>!r.selected)||read.conditional.axes[0].breaks[0]!==47.18112755)throw Error('Changed grouping');
  const update=patch=>call('geoda_view_update',{epoch,id,...patch});
  for(const patch of [{vm:'percentile'},{threshold:.01},{hk:11},{hm:'bad'}]){
    if(await update(patch).then(()=>true,()=>false))throw Error('Invalid update '+JSON.stringify(patch));
  }
  const results=[];
  for(const [method,count] of [['percentile',6],['box15',6],['box30',6],['stddev',6],['none',1],['geoequal',10]]){
    const {view}=await update({hm:method,hk:10});
    if(view.id!==id||view.summary.cols!==count||view.summary.axes[0].method!==method)throw Error(JSON.stringify(view));
    results.push([method,count]);
  }
  return {title,results,rows:read.matches};
}
module.exports={conditionalBins};
