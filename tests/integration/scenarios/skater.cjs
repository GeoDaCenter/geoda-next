async function skater({menu,toolbar,call,drive,capture}){
  const wait=async(f,label)=>{
    for(let i=0;i<410;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('SKATER: '+(label||f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Ceara');
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Clusters','skater');
  }else{
    await toolbar(()=>document.querySelector('[data-tool=clusters]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=skater]')));
    await toolbar(()=>document.querySelector('[data-command=skater]').click());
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
    const opt=k=>'[data-regional-setting='+k+']';
    await wait(()=>q(opt('k')));
    if(q(opt('k')).value!=='12'||!q('[data-region-publish]').disabled)throw Error('Defaults');
    await set(opt('minSize'),'10');
    q('[data-export-full]').click();
    q('button[type=submit]').click();
    await wait(()=>q('[data-region-ratio]')?.textContent==='0.266069');
    if(q('[data-spanning-tree]').children.length!==183)throw Error('Full tree');
    const sizes=Array.from(document.querySelectorAll('[data-regional-group]'),b=>b.closest('tr').children[1].textContent);
    if(sizes.join()!=='36,21,21,17,14,12,11,11,11,10,10,10')throw Error('Fig. 10 size '+sizes);
    await set(opt('k'),'7');
    q('[aria-label="Minimum Bound"]').click();
    await wait(()=>q(opt('boundField')+':enabled'));
    await set(opt('boundField'),'pop');
    if(!q(opt('minSize')).matches(':disabled')||q(opt('minSize')).value!=='1'||!q('[data-bound-slider]'))throw Error('Exclusive lower bounds');
    await set('[data-bound-slider]','9');
    await set(opt('bound'),'845238');
    q('[data-export-full]').click();
    q('button[type=submit]').click();
    await wait(()=>q('[data-region-shortfall]'));
    if(q('[data-spanning-tree]').children.length!==178)throw Error('Forest');
    q('[data-inspect119]').click();
    await wait(()=>q('[data-cuts119="0"]'));
    q('[data-inspect119]').click();
    q('[data-region-tab=summary]').click();
    await wait(()=>q('[data-regional-group="1"]').offsetWidth);
    q('[data-regional-group="1"]').click();
    q('[data-region-tab=map]').click();
    await wait(()=>document.querySelectorAll('[data-regions] [data-selected=true]').length===43);
    q('[data-show-tree]').click();
    await wait(()=>!q('[data-spanning-tree]'));
  },'skater180');
  const fitted=async()=>(await state()).windows.find(w=>w.kind==='skater'&&w.ready);
  await wait(async()=> (await fitted())?.summary.requested===7&&!(await fitted()).options.showTree);
  const {id,fields,summary:a}=await fitted();
  if(a.k!==6||+a.ratio.toFixed(6)!==.223103||a.counts.join()!=='43,40,36,32,26,7'||a.boundSums.some(x=>x<845238))throw Error('SKATER '+a.ratio+' '+a.counts);
  if(capture)await capture('skater');
  const forest=await call('geoda_cluster_tree',{epoch,id});
  if(forest.edges!==178)throw Error('GWT');
  const {view:b}=await call('geoda_view_update',{epoch,id,numberOfRegions:12,minRegionSize:10,boundField:'',regionPage:'summary'});
  if(b.summary.k!==12||+b.summary.ratio.toFixed(6)!==.266069||b.options.minSize!==10)throw Error('Region size');
  const {view:c}=await call('geoda_view_open',{epoch,kind:'skater',fields,k:7,boundField:'pop',bound:845238});
  if(c.summary.counts.join()!==a.counts.join())throw Error('Population');
  const out=await call('geoda_cluster_save',{epoch,id:c.id,field:'SKAT6'});
  return {ratio:a.ratio,requested:a.requested,counts:a.counts,forest:forest.edges,size:b.summary.counts,saved:out.rows};
}
module.exports={skater};
