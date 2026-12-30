async function biLisa({menu,toolbar,call,drive,capture,save,reopen}){
  const wait=async(f,label)=>{
    for(let i=0;i<410;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('biLisa: '+(label||f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoSDOH');
  const kind='localBi';
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Space','localBi');
  }else{
    await toolbar(()=>document.querySelector('[data-tool=lisa-menu]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=localBi]')));
    await toolbar(()=>document.querySelector('[data-command=localBi]').click());
  }
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=localBi] '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('[role=alert]')?.textContent);
    };
    async function set(s,v){
      const el=q(s);Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
      await wait(()=>q(s).value===v);
    }
    await wait(()=>q('#lisa26-next'));
    await set('#moran24-variable-1','ChldPvt14');
    await wait(()=>q('#lisa26-next:disabled'));
    await set('#moran24-variable-1','EP_CROWD');
    q('#lisa28-reverse').click();
    await wait(()=>q('#moran24-variable-0').value==='EP_CROWD');
    q('#lisa28-reverse').click();
    await wait(()=>q('#moran24-variable-0').value==='ChldPvt14');
    q('#lisa26-next').click();
    await wait(()=>q('#lisa26-show-cluster'));
    if(!q('#lisa26-show-cluster').checked||q('#lisa26-show-significance').checked||q('#lisa26-show-scatter').checked)throw Error('BiLISA outputs');
    q('#lisa26-run').click();
    await wait(()=>q('[data-lisa-cluster="3"]'));
    if(!q('.lisa-bar h3').textContent.includes('ChldPvt14 w/ EP_CROWD'))throw Error('Variable order');
    q('.lm-canvas svg').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await wait(()=>q('#lisa26-options[aria-expanded=true]'));
    q('#lisa26-save').click();
    await wait(()=>q('.lisa-save'));
    if(Array.from(q('.lisa-save').querySelectorAll('input[type=text]'),e=>e.value).join()!=='LISA_I,LISA_CL,LISA_P')throw Error('Default names');
    q('#lisa26-done').click();
    await wait(()=>!q('.lisa-save'));
    q('[data-lisa-cluster="3"]').click();
    await wait(()=>q('[data-lisa-cluster="3"][data-selected="34"]'));
  },'biLisa195');
  const main=async()=>(await state()).windows.find(w=>w.kind===kind&&w.ready);
  await wait(main,'BiLISA');
  const b=await main();
  if(b.summary.counts.join()!=='475,90,154,34,38')throw Error('Classic 999 '+JSON.stringify(b.summary.counts));
  if(capture)await capture('bivariate','[data-study=localBi] .lm-canvas svg');
  const {view:a}=await call('geoda_view_update',{epoch,id:b.id,threshold:.01,permutations:99999,scatter:true,significance:true});
  if(a.summary.counts.join()!=='609,58,95,15,14')throw Error('Forward');
  const linked=async()=>{const w=await main();return w&&(await state()).windows.filter(t=>t.sourceId===w.id&&t.ready).map(t=>t.role).sort().join()==='localScatter,significance'};
  await wait(linked,'linked outputs');
  const refs=require('../../reference/lisa54-legacy.json').cases;
  async function rowCheck(w,ref){
    const rows=await call('geoda_lisa_map',{epoch:w.id.split('/')[0],id:w.id,map:'cluster',output:'rows',page:7});
    if(rows.rows.length!==91||rows.rows.some(({local,p},i)=>p!==ref.p[i+700]||!(Math.abs(local-ref.local[i+700])<2e-12)))throw Error('Chicago reference');
  }

  await rowCheck(a,refs.forward);
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));

  await wait(linked,'BiLISA restored');
  const u=await main(),next=u.id.split('/')[0];
  const {view:reverse}=await call('geoda_view_update',{epoch:next,id:u.id,fields:[...u.fields].reverse(),scatter:false,significance:false});
  if(reverse.summary.counts.join()!=='560,72,119,38,2')throw Error('Reverse');
  await rowCheck(reverse,refs.reverse);
  const saved=await call('geoda_lisa_save',{epoch:next,id:u.id,indexField:'LISA_I',clusterField:'LISA_CL',significanceField:'LISA_P'});
  if(saved.rows!==791)throw Error('Save');
  return {forward:a.summary.counts,reverse:reverse.summary.counts,restored:3,rows:saved.rows};
}
module.exports={biLisa};
