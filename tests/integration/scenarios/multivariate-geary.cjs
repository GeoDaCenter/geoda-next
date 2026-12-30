async function multiGeary({menu,toolbar,call,drive,capture,save,reopen}){
  const wait=async(f,label)=>{
    for(let i=0;i<410;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('multiGeary: '+(label||f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoSDOH');
  const kind='gearyMulti';
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Space','gearyMulti');
  }else{
    await toolbar(()=>document.querySelector('[data-tool=lisa-menu]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=gearyMulti]')));
    await toolbar(()=>document.querySelector('[data-command=gearyMulti]').click());
  }
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=gearyMulti] '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('[role=alert]')?.textContent);
    };
    async function set(s,v){
      const el=q(s);Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
      await wait(()=>q(s).value===v);
    }
    await wait(()=>q('#lisa26-next'));
    const picker='#lisa28-fields ';
    if(q(picker+'[data-clear-variables]').closest('details'))throw Error('Hidden candidates');
    q(picker+'[data-clear-variables]').click();
    await wait(()=>q('#lisa26-next:disabled'));
    for(const name of ['ChldPvt14','EP_CROWD','EP_UNINSUR']){
      const item=()=>q(picker+'input[value="'+name+'"]');
      item().click();await wait(()=>item().checked);
    }
    q('#lisa26-next').click();
    await wait(()=>q('#lisa26-show-cluster'));
    if(!q('#lisa26-show-cluster').checked||q('#lisa26-show-significance').checked||q('#lisa26-show-scatter'))throw Error('Geary outputs');
    q('#lisa26-run').click();
    await wait(()=>q('[data-lisa-cluster="2"]'));
    if(!q('.lisa-bar h3').textContent.includes('ChldPvt14/EP_CROWD/EP_UNINSUR'))throw Error('Fields');
    q('.lm-canvas svg').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await wait(()=>q('#lisa26-options[aria-expanded=true]'));
    q('#lisa26-save').click();
    await wait(()=>q('.lisa-save'));
    if(Array.from(q('.lisa-save').querySelectorAll('input[type=text]'),e=>e.value).join()!=='Geary_I,Geary_CL,Geary_P')throw Error('Default names');
    q('#lisa26-done').click();
    await wait(()=>!q('.lisa-save'));
    q('[data-lisa-cluster="2"]').click();
    await wait(()=>q('[data-lisa-cluster="2"][data-selected="6"]'));
    q('#lisa26-options').click();
    await wait(()=>q('#lisa-display-menu'));
    q('#lisa-display-menu').click();
    await wait(()=>q('#lisa26-show-scatter'));
    q('#lisa26-show-scatter').click();
    await wait(()=>q('#lisa26-show-scatter').checked);
    if(q('canvas[role=img]'))throw Error('PCP embedded inside Geary map');
  },'multiGeary196');
  const main=async()=>(await state()).windows.find(w=>w.kind===kind&&w.ready);
  const linked=async()=>{const w=await main();return w&&(await state()).windows.some(t=>t.sourceId===w.id&&t.ready&&t.role==='localParallel'&&t.fields.join()===w.fields.join())};
  await wait(linked,'linked PCP');
  const b=await main();
  if(b.summary.counts.join()!=='293,492,6')throw Error('Classic 999 '+JSON.stringify(b.summary.counts));
  await drive('study',async()=>{
    for(let i=0;i<500;i++){
      const c=document.querySelector('[data-linked-parallel] canvas[role=img]');
      if(c?.dataset.selected==='6'&&c.dataset.visible==='791')return;
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error('Linked canvas');
  },'parallel196');
  if(capture)await capture('pcp','[data-linked-parallel]');
  const {view:a}=await call('geoda_view_update',{epoch,id:b.id,threshold:.01,permutations:99999,significance:true});
  if(a.summary.counts.join()!=='447,342,2'||a.summary.cuts.join()!=='447,155,105,61,23')throw Error('Counts '+a.summary.counts+' cuts '+a.summary.cuts);
  async function rowCheck(w,ref){
    const rows=await call('geoda_lisa_map',{epoch:w.id.split('/')[0],id:w.id,map:'cluster',output:'rows',page:7});
    if(rows.rows.length!==91||rows.rows.some(({local,p},i)=>p!==ref.p[i+700]||!(Math.abs(local-ref.local[i+700])<2e-12)))throw Error('Chicago reference');
  }

  await rowCheck(a,require('../../reference/lisa54-legacy.json').cases.multi);
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));

  await wait(linked,'Restored parallel');
  const u=await main(),next=u.id.split('/')[0];
  await wait(async()=>(await state()).windows.some(t=>t.sourceId===u.id&&t.role==='significance'&&t.ready),'significance');
  const {view:v}=await call('geoda_view_update',{epoch:next,id:u.id,correction:'bonferroni'});
  if(v.summary.counts.join()!=='768,23,0')throw Error('Bonferroni');
  const saved=await call('geoda_lisa_save',{epoch:next,id:u.id,indexField:'Geary_I',clusterField:'Geary_CL',significanceField:'Geary_P'});
  if(saved.rows!==791)throw Error('Save');
  return {counts:a.summary.counts,adjusted:v.summary.counts,restored:3,rows:saved.rows};
}
module.exports={multiGeary};
