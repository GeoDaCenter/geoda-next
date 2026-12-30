async function azp({menu,toolbar,call,drive,capture,save,reopen}){
  const wait=async(f,label)=>{
    for(let i=0;i<410;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('AZP: '+(label||f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Ceara');
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Clusters','azp');
  }else{
    await toolbar(()=>document.querySelector('[data-tool=clusters]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=azp]')));
    await toolbar(()=>document.querySelector('[data-command=azp]').click());
  }
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=azp] '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('[role=alert]')?.textContent);
    };
    async function set(s,v){
      const el=q(s);Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
      await wait(()=>q(s).value===v);
    }
    const setting=k=>'[data-setting='+k+']';
    const change=(k,v)=>set(setting(k),String(v));
    const metric=k=>JSON.parse(q('[data-metric='+k+']')?.title||'null');
    await wait(()=>q(setting('search')));
    if(!q(setting('tabu')).disabled||!q(setting('cooling')).disabled)throw Error('Local search settings');
    await change('search','tabu');
    if(q(setting('tabu')).disabled||!q(setting('iterations')).placeholder.includes('15'))throw Error('ConvTabu');
    await change('search','sa');
    if(q(setting('cooling')).disabled||!q(setting('tabu')).disabled)throw Error('SA options');
    q('[data-arisel]').click();
    await wait(()=>q(setting('starts')).value==='10');
    q('[data-schc-start]').click();
    await wait(()=>q(setting('starts')).value==='1'&&!q('[data-arisel]').checked);
    await change('cooling',.8);
    await change('iterations',5);
    await set('[data-cluster-output]','AZP12');
    q('button[type=submit]').click();
    await wait(()=>metric('withinSS'));
    if(Math.abs(metric('initialSS')-588.39149)>.0001||Math.abs(metric('withinSS')-549.596509)>.00001||
      q('#hierarchy-field').value!=='AZP12'||q('[data-search-method]').dataset.source!=='SCHC · Ward')throw Error('SCHC initialization '+metric('withinSS'));
    q('[data-group="0"]').click();
    await wait(()=>document.querySelectorAll('[data-cluster-map] [data-selected=true]').length===95);
    q('[data-cluster-map]').dispatchEvent(new MouseEvent('contextmenu',{button:2,bubbles:true,cancelable:true}));
    await wait(()=>q('[data-submenu="Selection Shape"]'));
    q('[data-submenu="Selection Shape"]').click();
    await wait(()=>q('[data-cluster-shape=circle]'));
    q('[data-cluster-shape=circle]').click();
    q('[data-cluster-map]').scrollIntoView({block:'center'});
  },'azp182');
  const fitted=async()=>(await state()).windows.find(w=>w.kind==='azp'&&w.ready);
  await wait(async()=> (await fitted())?.options.shape==='circle');
  const {id,summary:a}=await fitted();
  if(capture)await capture('azp');
  if(a.counts[0]!==95||a.components.some(x=>x!==1))throw Error('Membership '+a.counts);
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  await wait(fitted,'restored AZP');
  const restored=await fitted(),project=(await state()).epoch;
  if(!restored.options.initialSchc||restored.options.shape!=='circle'||restored.summary.withinSS!==a.withinSS)throw Error('Restore');
  const {view:b}=await call('geoda_view_update',{epoch:project,id:restored.id,initialSchc:false,zoningSearch:'tabu',tabu:50,maxIterations:25});
  if(Math.abs(b.summary.withinSS-658.326264)>.00001)throw Error('Tabu');
  const {view:c}=await call('geoda_view_open',{epoch:project,kind:'azp',fields:restored.fields,numberOfRegions:12,zoningSearch:'azp',seed:123456789});
  if(Math.abs(c.summary.withinSS-670.704092)>.00001)throw Error('AZP');
  const out=await call('geoda_cluster_save',{epoch:project,id:c.id,field:'AZP12'});
  return {local:c.summary.withinSS,tabu:b.summary.withinSS,schc:a.withinSS,restored:true,saved:out.rows};
}
module.exports={azp};
