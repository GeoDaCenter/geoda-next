async function lisaScope({call,menu,toolbar,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const {view:parent}=await call('geoda_view_open',{epoch,kind:'lisa26',fields:['p_PHA10'],cluster:true,significance:true});
  let child;
  for(let i=0;i<200;i++){
    child=(await state()).windows.find(w=>w.sourceId===parent.id&&w.ready&&w.role==='significance');
    if(child)break;
    await new Promise(r=>setTimeout(r,25));
  }
  const {id}=child;
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-linked-lisa] '+s);
    const wait=async f=>{
      for(let i=0;i<240;i++){if(f())return;await new Promise(r=>setTimeout(r,25))}
      throw Error(String(f)+' '+q('[role=alert]')?.textContent+' '+q('.lisa-summary')?.textContent);
    };
    await wait(()=>q('.lm-canvas svg'));
    const marks=()=>[...q('.lm-canvas').querySelectorAll('path[data-marked=true]')];
    const selected={};
    for(const [scope,n] of [['cores',116],['neighbors',252],['both',368]]){
      await wait(()=>q('[data-lisa-trigger]:enabled'));
      q('.lm-canvas svg').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
      await wait(()=>q('[data-submenu=scope]'));
      q('[data-submenu=scope]').click();
      await wait(()=>q('[data-lisa-scope]'));
      q('[data-lisa-scope='+scope+']').click();
      await wait(()=>marks().length===n);
      selected[scope]=new Set(marks().map(p=>p.dataset.slot));
      if(marks().some(p=>p.getAttribute('stroke')==='#ff7319'||p.getAttribute('opacity')!=='1'))throw Error('highlight');
    }
    const union=new Set([...selected.cores,...selected.neighbors]);
    if(union.size!==368||[...union].some(k=>!selected.both.has(k)))throw Error('scope overlap');
  },'lisaScope289');
  if(capture)await capture('neighbors','[data-linked-lisa]');
  const s=await state();
  const read=await call('geoda_lisa_map',{epoch,id,scope:'neighbors',output:'rows',map:'significance'});
  if(read.matches!==252||read.rows.some(row=>row.category!==0||!row.selected))throw Error('linked rows');
  const select=(revision,target,scope,mode)=>call('geoda_lisa_select',{epoch,id:target,scope,revision,mode});
  const cores=await select(s.revision,id,'neighbors','subtract');
  if(cores.selectedCount!==116||cores.matched!==252)throw Error('subtract neighbors');
  if(await select(s.revision,id,'both','toggle').then(()=>true,()=>false))throw Error('stale write');
  const neighbors=await select(cores.revision,parent.id,'both','toggle');
  const both=await select(neighbors.revision,id,'cores','add');
  if(neighbors.selectedCount!==252||both.selectedCount!==368||both.selectedKeys.slice().sort().join()!==s.selectedKeys.slice().sort().join())throw Error('selection drift');
  return {cores:cores.selectedCount,neighbors:neighbors.selectedCount,both:both.selectedCount,linked:read.matches};
}
module.exports={lisaScope};
