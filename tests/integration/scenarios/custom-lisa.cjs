async function customLisa({call,toolbar,menu,drive,capture}){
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
    conditionalWindow:true,verticalField:'Region',vm:'unique'});
  const child=async()=>(await state()).windows.find(w=>w.role==='conditionalLisa'&&w.ready);
  const {id}=await wait(child);
  const editor=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-conditional-lisa] '+s);
    const wait=async f=>{for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f)+' '+q('[role=alert]')?.textContent)};
    const click=async s=>{await wait(()=>q(s));q(s).click()};
    await click('[data-lisa-trigger]');await click('[data-submenu=v]');await click('[data-submenu=custom]');
    await click('[data-new-custom]');await wait(()=>q('.cat-prompt[open] input'));
    if(q('.cat-prompt input').value!=='Custom Breaks (Region)')throw Error('Title');
    await click('.cat-prompt .main-action');await wait(()=>q('#category-apply:enabled'));
    const x=q('#category-break-0');
    if(Number(x.value)!==1.5||Number(q('#category-break-6').value)!==7.5)throw Error('Initial midpoints');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(x,'2.25');
    x.dispatchEvent(new Event('input',{bubbles:true}));await wait(()=>q('#category-apply:enabled')&&Number(x.value)===2.25);
    return q('.category-editor h2').textContent;
  },'customLisa304');
  if(capture)await capture('editor','[data-conditional-lisa]');
  await drive('study',async()=>document.querySelector('[data-conditional-lisa] #category-apply').click(),'customLisa304');
  const method='custom:Custom Breaks (Region)';
  const applied=await wait(async()=>{const v=await child();return v?.summary?.axes[0].method===method&&v});
  const read=()=>call('geoda_lisa_map',{epoch,id,map:'cluster',output:'rows'});
  const {conditional}=await read();
  const sizes=conditional.groups.map(g=>g.total);
  if(conditional.axes[0].breaks[0]!==2.25||sizes.join()!=='121,70,68,20,155,41,0,95')throw Error(JSON.stringify(conditional));
  const source=(await state()).windows.find(w=>w.id===parent.id);
  if(source.summary.counts.join()!==parent.summary.counts.join())throw Error('Changed local statistics');
  await call('geoda_view_update',{epoch,id,vm:'geoquantile',vk:3});
  const {view}=await call('geoda_view_update',{epoch,id,vm:method});
  if(view.summary.rows!==8||view.summary.recipe.vk!==8)throw Error('Lost saved classification');
  const stored=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-conditional-lisa] '+s);
    for(const s of ['[data-lisa-trigger]','[data-submenu=v]','[data-submenu=custom]','[data-custom-title]']){
      for(let i=0;i<100&&!q(s);i++)await new Promise(r=>setTimeout(r,20));
      if(s==='[data-custom-title]')return q(s)?.getAttribute('aria-pressed');
      q(s).click();
    }
  },'customLisa304');
  if(stored!=='true')throw Error('Profile not available in submenu');
  return {editor,sizes,recipe:applied.summary.recipe};
}
module.exports={customLisa};
