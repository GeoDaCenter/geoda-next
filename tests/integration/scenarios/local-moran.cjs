async function localMoran({menu,toolbar,call,drive,capture,save,reopen}){
  const wait=async(f,label)=>{
    for(let i=0;i<410;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('localMoran: '+(label||f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  const kind='lisa26';
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Space','lisa26');
  }else{
    await toolbar(()=>document.querySelector('[data-tool=lisa-menu]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=lisa26]')));
    await toolbar(()=>document.querySelector('[data-command=lisa26]').click());
  }
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=lisa26] '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('[role=alert]')?.textContent);
    };
    async function set(s,v){
      const el=q(s);Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
      await wait(()=>q(s).value===v);
    }
    await wait(()=>q('#lisa26-next'));
    await set('#lisa26-variable','p_PHA10');
    q('#lisa26-next').click();
    const out=k=>q('#lisa26-show-'+k);
    await wait(()=>out('significance'));
    if(!out('cluster').checked||out('significance').checked||out('scatter').checked)throw Error('Classic defaults');
    out('cluster').click();
    await wait(()=>q('#lisa26-run:disabled'));
    q('#lisa26-done').click();
    await wait(()=>!q('#lisa26-run'));
    q('#lisa26-next').click();
    await wait(()=>out('cluster')?.checked);
    out('significance').click();
    await wait(()=>out('significance').checked);
    out('scatter').click();
    await wait(()=>out('scatter').checked);
    q('#lisa26-run').click();
    await wait(()=>q('[data-lisa-cluster="1"]'));
    if(q('[data-lisa-map=significance]')||q('[data-lisa-quadrant]'))throw Error('Combined output windows');
    const menu=async()=>{
      q('.lm-canvas svg').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
      await wait(()=>q('#lisa26-options[aria-expanded=true]'));
    };
    await menu();
    q('#lisa26-save').click();
    await wait(()=>q('.lisa-save'));
    const names=Array.from(q('.lisa-save').querySelectorAll('input[type=text]'),x=>x.value);
    if(names.join()!=='LISA_I,LISA_CL,LISA_P'||q('.lisa-save input:not(:checked)[type=checkbox]'))throw Error(names);
    q('#lisa26-done').click();
    await wait(()=>!q('.lisa-save'));
    await menu();
    q('#lisa26-random').click();
    await wait(()=>q('#lisa26-seed'));
    await set('#lisa26-permutations','other');
    await set('[aria-label="Other permutations"]','99999');
    q('#lisa26-done').click();
    await wait(()=>q('#lisa26-permutations').value==='999');
    q('[data-lisa-cluster="1"]').click();
    await wait(()=>q('[data-lisa-cluster="1"][data-selected="40"]'));
  },'localMoran190');
  const outputs=async()=>{
    const all=(await state()).windows;
    const main=all.find(w=>w.kind===kind&&w.ready);
    const peers=all.filter(w=>w.sourceId===main?.id&&w.ready);
    const sig=peers.find(w=>w.role==='significance'),scatter=peers.find(w=>w.role==='localScatter');
    return main&&sig&&scatter&&{main,sig,scatter};
  };
  await wait(outputs,'three result windows');
  const {main,sig}=await outputs(),s=main.summary;
  if(s.counts.join()!=='454,40,48,12,16'||s.cuts.join()!=='454,72,35,9')throw Error(JSON.stringify(s));
  if('members' in s)throw Error('Unexpected raw row payload in window summary');
  if(capture)await capture('local-scatter');
  const rows=await call('geoda_lisa_map',{epoch,id:sig.id,map:'significance',category:1,output:'rows'});
  if(rows.matches!==72)throw Error('Linked map rows');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  await wait(outputs,'restore linked views');
  const {main:u}=await outputs(),next=u.id.split('/')[0];
  const {view:v}=await call('geoda_view_update',{epoch:next,id:u.id,threshold:.01,scatter:false,significance:false});
  if(v.summary.counts.join()!=='526,14,22,1,7')throw Error('New cutoff');
  const saved=await call('geoda_lisa_save',{epoch:next,id:u.id,indexField:'LISA_I',clusterField:'LISA_CL',significanceField:'LISA_P'});
  if(saved.rows!==570||saved.fields.length!==3)throw Error('Save to table');
  return {counts:s.counts,levels:s.cuts,restored:3,filtered:v.summary.significant,fields:saved.fields};
}
module.exports={localMoran};
