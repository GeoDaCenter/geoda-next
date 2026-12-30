async function scmeans({menu,toolbar,call,drive,capture}){
  const wait=async(f,label)=>{
    for(let i=0;i<410;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('SC K Means: '+(label||f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Ceara');
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Clusters','scmeans');
  }else{
    await toolbar(()=>document.querySelector('[data-tool=clusters]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=scmeans]')));
    await toolbar(()=>document.querySelector('[data-command=scmeans]').click());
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
    await wait(()=>q('[data-regional-setting=init]'));
    if(q('[data-regional-setting=k]').value!=='12'||q('[data-regional-setting=starts]').value!=='150'||q('[data-regional-setting=iterations]').value!=='1000')throw Error('Defaults');
    q('[aria-label="Minimum Bound"]').click();
    await wait(()=>q('[data-regional-setting=boundField]:enabled'));
    await set('[data-regional-setting=boundField]','pop');
    await set('[data-bound-slider]','0.1');
    await set('[data-regional-setting=bound]','1');
    await set('[data-region-output]','CearaSC');
    q('button[type=submit]').click();
    await wait(()=>q('[data-sc-bound]')&&q('[data-cluster-map]'));
    if(q('#hierarchy-field').value!=='CearaSC')throw Error('Field');
    q('[data-regional-group="1"]').click();
    await wait(()=>q('[data-cluster-map] [data-selected=true]'));
    q('[data-cluster-map]').dispatchEvent(new MouseEvent('contextmenu',{button:2,bubbles:true,cancelable:true}));
    await wait(()=>q('[data-submenu="Selection Shape"]'));
    q('[data-submenu="Selection Shape"]').click();
    await wait(()=>q('[data-cluster-shape=circle]'));
    q('[data-cluster-shape=circle]').click();
    q('[data-cluster-map]').scrollIntoView({block:'center'});
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  },'scmeans178');
  const fitted=async()=>(await state()).windows.find(w=>w.kind==='scmeans'&&w.ready);
  await wait(async()=> (await fitted())?.options.shape==='circle');
  const {id,summary:a,fields}=await fitted();
  if(a.components.some(v=>v!==1)||a.changed!==114||a.bound.initial.length!==12||a.bound.final.some(v=>v<1)||
    +a.ratio.toFixed(6)!==.285235)throw Error('Repair '+JSON.stringify(a).slice(0,420));
  if(capture)await capture('scmeans');
  const {view:before}=await call('geoda_view_update',{epoch,id,sourceClusters:true});
  if(+before.summary.ratio.toFixed(6)!==.682038)throw Error('Initial clusters');
  const {view:b}=await call('geoda_view_update',{epoch,id,spatialMode:'auto'});
  if(+b.summary.weight.toFixed(6)!==.890015||b.summary.applied!==.89||+b.summary.ratio.toFixed(6)!==.247392)throw Error('Auto '+b.summary.weight);
  const {view:c}=await call('geoda_view_open',{epoch,kind:'scmeans',fields,k:4,starts:12,init:'random',weights:'queen'});
  if(c.summary.components.join()!=='1,1,1,1')throw Error('Random start');
  const out=await call('geoda_cluster_save',{epoch,id:c.id,field:'SC4'});
  return {changed:a.changed,original:before.summary.ratio,ratio:a.ratio,weight:b.summary.weight,random:c.summary.counts,rows:out.rows};
}
module.exports={scmeans};
