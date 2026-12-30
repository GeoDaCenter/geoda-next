async function correlogram({menu,toolbar,call,drive,capture,save,reopen}){
  const wait=async(f,label)=>{
    for(let i=0;i<410;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('correlogram: '+(label||f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ItalyBanks');
  const kind='spatialCorrelogram';
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Space','spatialCorrelogram');
  }else{
    await toolbar(()=>document.querySelector('[data-tool=pair-menu]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=spatialCorrelogram]')));
    await toolbar(()=>document.querySelector('[data-command=spatialCorrelogram]').click());
  }
  await drive('study',async()=>{
    const q=s=>document.querySelector('.pairs23 '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('[role=alert]')?.textContent);
    };
    async function set(s,v){
      const el=q(s);Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
      await wait(()=>q(s).value===v);
    }
    await wait(()=>q('[data-estimated="33930"]'));
    q('.pair-params input[type=checkbox]').click();
    await wait(()=>q('[data-estimated="17095"]')&&q('[data-max-distance]').value==='500');
    await set('[aria-label="Number of Bins"]','15');
    await set('[aria-label="Distance cutoff"]','150000');
    q('button[type=submit]').click();
    await wait(()=>q('[data-pairs="6579"]'));
    q('svg').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await wait(()=>q('[data-submenu=View]'));
    q('[data-submenu=View]').click();
    await wait(()=>q('.lisa-actions div:not([hidden]) .pair-flag input[type=checkbox]'));
    q('.lisa-actions div:not([hidden]) .pair-flag input[type=checkbox]').click();
    await wait(()=>q('tbody tr:nth-child(15) button'));
    q('svg').dispatchEvent(new MouseEvent('pointerdown',{bubbles:true}));
    q('tbody tr:nth-child(15) button').click();
    await wait(()=>q('[data-bin="14"][data-linked="228"]'));
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  },'correlogram188');
  const current=async()=>(await state()).windows.find(w=>w.kind===kind&&w.ready);
  await wait(async()=> (await current())?.options.statistics,'save statistics');
  const {id,summary:s}=await current();
  if(capture)await capture('correlogram');
  const counts=[111,231,383,461,459,450,449,470,492,441,481,478,522,558,593];
  const values=[.503,.483,.189,.298,.162,-.063,-.118,-.041,.042,.007,.004,.043,.062,-.023,-.041];
  if(s.bins.length!==15||s.bins.some((b,i)=>b.count!==counts[i]||Math.abs(b.avg-values[i])>.00051)||
     Math.abs(s.range.estimate-52203.683)>.001)throw Error(JSON.stringify(s.bins.map(b=>[b.count,b.avg]))+JSON.stringify(s.range));
  const page=await call('geoda_pair_rows',{epoch,id,bin:15,offset:220,limit:10});
  if(page.total!==228||new Set(page.keys).size!==8)throw Error('Endpoint keys');
  const {view:u}=await call('geoda_view_update',{epoch,id,bandwidth:.65,status:false,axisDigits:1});
  if(u.options.status||u.summary.bins.every((b,i)=>b.lowess===s.bins[i].lowess))throw Error('Refit');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  await wait(async()=>!!(await current()),'restored');
  const v=await current();
  if(v.options.status||v.options.bandwidth!==.65||v.options.coordinates.join()!=='COORD_X,COORD_Y'||JSON.stringify(v.summary.bins)!==JSON.stringify(u.summary.bins))throw Error('Restore');
  return {pairs:s.count,bins:s.bins.length,zero:s.range.estimate,endpoints:page.total,restored:true};
}
module.exports={correlogram};
