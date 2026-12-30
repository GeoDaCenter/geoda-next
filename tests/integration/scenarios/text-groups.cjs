// ChicagoCCA, classic Map > Conditional Map, with a single district condition.
async function textGroups({call,drive,toolbar,menu,capture,save,reopen}){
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
    for(const i of [0,1,2]){
      if(!!q('[data-variable="'+i+'"] [value=district]')!==(i!==2))throw Error('Type filtering');
    }
    q('[data-variable-sort]').click();
    await wait(()=>q('[data-variable-sort]').checked);
    const names=Array.from(q('[data-variable="0"]').options,o=>o.value).slice(1);
    if(names.some((f,i)=>i&&names[i-1].localeCompare(f,undefined,{numeric:true,sensitivity:'base'})>0))throw Error('Sort');
    for(const [i,v] of [[0,'district'],[2,'TOT_POP']]){
      const el=q('[data-variable="'+i+'"]');
      el.value=v;el.dispatchEvent(new Event('change',{bubbles:true}));
    }
    await wait(()=>q('[data-variable-ok]:enabled'));
    if(q('[data-usable]').dataset.usable!=='77')throw Error('Missing text');
    q('[data-variable-ok]').click();
    await wait(()=>q('[data-horizontal]'));
    const map=q('[data-micromap]');
    if(q('[data-horizontal]').getBoundingClientRect().height<10||getComputedStyle(map).touchAction!=='none')
      throw Error('Unreadable map or lost brush');
    map.parentElement.scrollLeft=map.scrollWidth;
    if(q('[data-horizontal="8.5"]').getBoundingClientRect().right>map.parentElement.getBoundingClientRect().right)
      throw Error('Cannot reach last district');
    map.parentElement.scrollLeft=0;
    const labels=[...document.querySelectorAll('[data-micromap] [data-horizontal]')].map(el=>el.textContent);
    q('[data-micromap]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,button:2,cancelable:true}));
    await wait(()=>q('.lisa-actions:not([hidden])'));
    q('[data-submenu="Horizontal Bins Breaks"]').click();
    await wait(()=>q('[data-setting="Horizontal Bins Breaks"]:disabled'));
    if(q('[data-setting="Horizontal Bins Breaks"]').value!=='unique')throw Error('Classification');
    q('[data-back]').click();
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    return labels;
  },'textGroups233');
  const order=['South Side','Far North','Northwest Side','North Side','West Side','Central','Far South Side','Southwest Side','Far Southwest Side'];
  const counts=[12,12,6,5,9,3,12,12,6];
  await wait(current);
  const {summary,id}=await current();
  if(labels.join()!==order.join()||summary.horizontalLabels.join()!==order.join()||summary.counts.join()!==counts.join())
    throw Error(JSON.stringify({labels,summary}));
  if(capture)await capture('district');
  const link=await call('geoda_class_select',{epoch,id,revision:(await state()).revision,categories:[6],mode:'replace'});
  if(link.selectedCount!==3)throw Error('Central');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  await wait(current);
  const restored=await current();
  if(restored.id===id||restored.summary.horizontalLabels.join()!==order.join())throw Error('Project restore');
  const update=async args=>call('geoda_view_update',{epoch:(await state()).epoch,id:restored.id,...args});
  let failed=0;
  for(const args of [{hm:'geoquantile'},{fields:['community','TOT_POP']},{fields:['district','community']}]){
    try{await update(args)}catch{failed++}
  }
  if(failed!==3||(await current()).version!==restored.version)throw Error('Accepted invalid classification');
  const {view}=await update({facet:'box',hm:'none',vm:'unique',fields:['district','TOT_POP']});
  if(view.summary.verticalLabels.join()!==order.slice().reverse().join()||
    view.summary.counts.join()!==counts.slice().reverse().join()||!view.summary.cells.every(c=>Number.isFinite(c.median)))
    throw Error(JSON.stringify(view));
  const {view:mixed}=await update({facet:'histogram',hm:'geoquantile',hk:2,fields:['2000_POP','district','TOT_POP']});
  if(mixed.summary.rows!==9||mixed.summary.cols!==2||mixed.summary.counts.reduce((a,b)=>a+b,0)!==77)
    throw Error('Mixed axes');
  return {labels,counts,restored:true,failed,linked:link.selectedCount,vertical:view.summary.verticalLabels,mixed:mixed.summary.counts};
}
module.exports={textGroups};
