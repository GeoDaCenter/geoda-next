async function oneCategory({call,toolbar,drive,menu,save,reopen,capture}){
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(capture)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<360;i++){
      const v=await f();if(v)return v;
      await new Promise(r=>setTimeout(r,26));
    }
    throw Error(String(f));
  };
  const probe=await call('geoda_custom_breaks',{epoch,field:'TOT_POP',title:'Group',action:'preview',breaks:[],colors:['#d95f0e']});
  if(probe.legend.length!==1||probe.legend[0].count!==77)throw Error('Tool preview');
  if(menu)await menu('Map','map-custom-new');
  else await toolbar(async()=>{
    document.querySelector('[data-menu=Map]').click();
    await new Promise(requestAnimationFrame);
    const create=document.querySelector('[data-command=map-custom-new]');
    if(create.closest('details'))create.closest('details').open=true;
    create.click();
  });
  const ui=await drive('study',async()=>{
    const q=s=>document.querySelector('.category-editor '+s);
    const wait=async f=>{
      for(let i=0;i<290;i++){if(f())return;await new Promise(r=>setTimeout(r,24))}
      throw Error(String(f)+' '+document.body.innerText.slice(-270));
    };
    const set=(s,v)=>{
      const el=q(s);Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,String(v));
      el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
    };
    const ok=()=>q('.cat-prompt .main-action').click();
    await wait(()=>q('#category-initial'));set('#category-initial','TOT_POP');ok();
    await wait(()=>q('.cat-prompt input'));set('.cat-prompt input','All areas');ok();
    await wait(()=>q('#category-apply:enabled'));
    set('#category-k',1);
    await wait(()=>q('#category-apply:enabled')&&q('.cat-bars')?.dataset.counts==='[77]');
    if(q('#category-break-0')||!q('.cat-slider input:disabled')||q('.cat-row input').value!=='#d95f0e')throw Error('Single category');
    q('#category-apply').click();
    await wait(()=>q('#category-profile')?.value==='All areas'&&q('#category-to-table:enabled'));
    return q('.cat-legend').innerText;
  },'oneCategory360');
  if(capture)await capture('one','#category-to-table');
  await drive('study',async()=>{
    const q=s=>document.querySelector('.category-editor '+s);
    q('#category-to-table').click();
    for(let i=0;i<120&&!q('.cat-prompt input');i++)await new Promise(r=>setTimeout(r,20));
    if(q('.cat-prompt input').value!=='CATEGORIES')throw Error('Default field');
    q('.cat-prompt .main-action').click();
  },'oneCategory360');
  const changed=await wait(async()=>{
    try{const s=await state();return s.epoch!==epoch&&s}catch{return null}
  });
  epoch=changed.epoch;
  const style='custom:All areas';
  const {view}=await call('geoda_view_open',{epoch,kind:'HISTOGRAM',fields:['TOT_POP'],histogramMethod:style});
  if(view.summary.bins.length!==1||view.summary.bins[0].count!==77)throw Error('Histogram');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  const s=await wait(async()=>{
    const ws=await state();
    return ws.windows.some(w=>w.ready&&w.kind==='HISTOGRAM'&&w.options.method===style)&&ws;
  });
  const {rows}=await call('geoda_table_read',{epoch:s.epoch,fields:['CATEGORIES'],limit:77});
  if(!s.mapStyles.includes(style)||rows.length!==77||rows.some(r=>+r.values[0]!==1))throw Error('Stored codes');
  return {ui,rows:rows.length,label:view.summary.bins[0].label};
}
module.exports={oneCategory};
