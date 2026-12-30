async function cartBreaks({call,toolbar,drive,menu,capture,save,reopen}){
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const wait=async f=>{
    for(let i=0;i<500;i++){
      const v=await f();if(v)return v;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error(String(f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const read=async id=>(await call('geoda_analysis_rows',{epoch,id})).rows;
  const {view}=await call('geoda_view_open',{epoch,kind:'cartogram',fields:['UND5','UND5']});
  const before=await read(view.id);
  const counts=v=>v.summary.legend.map(c=>c.count).join();
  if(counts(view)!=='0,19,19,20,17,2')throw Error('Hinge '+counts(view));
  const label=await drive('study',async()=>{
    const root=document.querySelector('[data-study=cartogram]'),q=s=>root.querySelector(s);
    const wait=async f=>{
      for(let i=0;i<250;i++){if(f())return;await new Promise(r=>setTimeout(r,24))}
      throw Error(String(f)+' '+root.innerText.slice(-300));
    };
    q('svg[data-panel]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:210,clientY:80}));
    await wait(()=>q('[data-submenu="Classification Themes"]'));
    q('[data-submenu="Classification Themes"]').click();
    await wait(()=>q('[data-cart-type]'));
    const select=q('[data-cart-type]');select.value='geojenks';
    select.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>q('[data-cart-solver]'));
    if(q('[data-cart-solver]').value!=='classic'||Array.from(q('[data-cart-classes]').options,o=>o.value).join()!=='2,3,4,5,6,7,8,9,10')
      throw Error('Classification menu');
    return q('[data-cart-solver]').parentElement.textContent;
  },'cartBreaks355');
  const current=async()=> (await state()).windows.find(w=>w.kind==='cartogram'&&w.ready&&w.options.style==='geojenks');
  const check=async v=>{
    const {legend,naturalSeed,breaks}=v.summary;
    if(v.options.naturalBreaks!=='classic'||naturalSeed!==123456789||counts(v)!=='17,21,17,15,7'||
       breaks.join()!=='1107,1792,3025,4867'||legend.map(c=>c.color).join()!=='#ffffd4,#fed98e,#fe9929,#d95f0e,#993404')
      throw Error(JSON.stringify([breaks,legend,naturalSeed]));
    const rows=await read(v.id);
    if(rows.length!==77||rows.some(({key,circle:c},i)=>{
      const p=before[i].circle;
      return key!==before[i].key||Math.hypot(p.x-c.x,p.y-c.y,p.radius-c.radius)>1e-6;
    }))throw Error('Cartogram moved');
  };
  const classic=await wait(current);
  await check(classic);
  if(capture)await capture('classified','[data-study=cartogram] [data-bin="4"]');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  const restored=await wait(current);
  epoch=(await state()).epoch;
  await check(restored);
  const {view:exact}=await call('geoda_view_update',{epoch,id:restored.id,naturalBreaks:'exact'});
  if(exact.options.naturalBreaks!=='exact'||exact.summary.naturalSeed!=null||exact.summary.legend[0].color==='#ffffd4')throw Error('Stale solver');
  return {label,hinge:counts(view),classic:counts(classic),restored:counts(restored),exact:counts(exact)};
}
module.exports={cartBreaks};
