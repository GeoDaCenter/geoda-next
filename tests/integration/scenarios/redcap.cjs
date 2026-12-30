async function redcap({menu,toolbar,call,drive,capture}){
  const wait=async(f,label)=>{
    for(let i=0;i<410;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('REDCAP: '+(label||f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Ceara');
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Clusters','redcap');
  }else{
    await toolbar(()=>document.querySelector('[data-tool=clusters]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=redcap]')));
    await toolbar(()=>document.querySelector('[data-command=redcap]').click());
  }
  await drive('study',async()=>{
    const q=s=>document.querySelector('.region21 '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('[role=alert]')?.textContent);
    };
    async function set(s,v){
      const el=q(s);Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
      await wait(()=>q(s).value===v);
    }
    const method='[data-regional-setting=linkage]';
    await wait(()=>q(method));
    if(Array.from(q(method).options,o=>o.value).join()!=='first,ward,average,complete,single'||!q('[data-regional-setting=distance]').disabled)throw Error('Methods');
    q('button[type=submit]').click();
    await wait(()=>q('[data-region-ratio]')?.textContent==='0.462740');
    q('[data-compare123]').click();
    await wait(()=>q('[data-common123="7"]'));
    const visible=()=>[...document.querySelectorAll('.region21 [data-regions]')].filter(s=>s.getBoundingClientRect().width);
    if(visible().length!==1||!visible()[0].closest('[data-tree123=REDCAP]'))throw Error('REDCAP viewport');
    q('[data-differ123]').click();
    await wait(()=>visible()[0].querySelectorAll('[data-selected=true]').length===13);
    q('[data-cut-method=SCHC]').click();
    await wait(()=>visible().length===1&&visible()[0].closest('[data-tree123=SCHC]'));
    if(visible()[0].querySelectorAll('[data-selected=true]').length!==13)throw Error('Selection lost');
    if(!q('label[for="hierarchy-field"]').textContent.includes('REDCAP'))throw Error('Ambiguous label output');
    visible()[0].dispatchEvent(new MouseEvent('contextmenu',{button:2,cancelable:true,bubbles:true}));
    const click=async s=>{await wait(()=>document.querySelector(s));document.querySelector(s).click()};
    await click('[data-submenu="Save & Export"]');
    if(window.study)await click('[data-save-plot]');
    else{
      const create=URL.createObjectURL,clickLink=HTMLAnchorElement.prototype.click;
      let image,name;
      try{
        URL.createObjectURL=b=>{image=b;return create.call(URL,b)};
        HTMLAnchorElement.prototype.click=function(){name=this.download};
        await click('[data-save-plot]');
        await wait(()=>image?.type==='image/png'&&image.size>3000);
        if(!name.includes('SCHC'))throw Error('Wrong comparison export '+name);
      }finally{URL.createObjectURL=create;HTMLAnchorElement.prototype.click=clickLink}
    }
    q('[data-common123]').scrollIntoView({block:'start'});
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  },'redcap181');
  const fitted=async()=>(await state()).windows.find(w=>w.kind==='redcap'&&w.ready);
  await wait(fitted);
  const {id,summary:a}=await fitted();
  if(+a.ratio.toFixed(5)!==.46274||+a.within.toFixed(3)!==589.912||a.total.toFixed()!=='1098')throw Error('Ward '+a.within);
  if(capture)await capture('redcap');
  const pair=async()=> (await call('geoda_cluster_tree',{epoch,id,compareCuts:true})).comparison;
  const ward=await pair();
  if(ward.method!=='schc'||ward.common.length!==7||ward.alternative.length!==4)throw Error('Ward cuts');
  const {view:b}=await call('geoda_view_update',{epoch,id,linkage:'first'});
  const first=await pair();
  if(first.method!=='skater'||first.common.length!==11||first.ratio!==b.summary.ratio)throw Error('SKATER cuts');
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  const next=await require('./classic-menus.cjs').sample(toolbar,call,'Arizona14');
  const {view:c}=await call('geoda_view_open',{epoch:next,kind:'redcap',fields:['ue90'],numberOfRegions:4,linkage:'complete',regionPage:'steps',explain:true});
  const trace=c.summary.trace;
  if(+c.summary.ratio.toFixed(6)!==.939986||trace.length!==3||trace.some(({edge,reduction},i)=>
    edge.map(Number).sort((x,y)=>x-y).join()!==['5,10','8,11','1,10'][i]||Math.abs(reduction-[9.820,1.441,.958][i])>.001))throw Error(JSON.stringify(trace));
  const out=await call('geoda_cluster_save',{epoch:next,id:c.id,field:'REDC4'});
  return {ratio:a.ratio,ward:ward.common.length,first:first.common.length,trace,saved:out.rows};
}
module.exports={redcap};
