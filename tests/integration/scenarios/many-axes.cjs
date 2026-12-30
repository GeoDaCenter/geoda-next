async function manyAxes({call,menu,toolbar,drive,capture,save,reopen}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  const state=()=>call('geoda_workspace_state',{});
  const current=async()=> (await state()).windows.find(w=>w.kind==='pcp'&&w.ready);
  const wait=async f=>{
    for(let i=0;i<300;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error('PCP '+f);
  };
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  await toolbar(()=>document.querySelector('[data-tool=pcp]').click());
  const count=await drive('study',async()=>{
    for(let i=0;i<300&&!document.querySelector('.m20 [data-variables40]');i++)await new Promise(r=>setTimeout(r,22));
    const root=document.querySelector('.m20'),q=s=>root.querySelector(s);
    const wait=async f=>{
      for(let i=0;i<350;i++){if(f())return;await new Promise(r=>setTimeout(r,22))}
      throw Error(String(f)+' '+root.innerText.slice(-254));
    };
    await wait(()=>q('[data-transfer="Include all"]'));
    q('[data-transfer="Include all"]').click();
    await wait(()=>!q('[data-variable-ok]').disabled);
    const count=q('[data-pcp-list="1"]').options.length;
    if(count<200)throw Error('Missing fields '+count);
    q('[data-variable-ok]').click();
    await wait(()=>q('[data-axis-page]')&&q('[data-handle="31"]'));
    const list=()=>Array.from(root.querySelectorAll('[data-axis68]'),el=>el.dataset.axis68);
    const fields=list();
    const sel=q('[data-axis-page]');
    sel.value='2';sel.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>list()[0]===fields[31]);
    const second=list();
    if(second.length!==32||q('[data-handle="1"]').offsetTop-q('[data-handle="0"]').offsetTop<52)throw Error('Axial spacing');
    q('[data-handle="1"]').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true}));
    await wait(()=>list()[2]===second[1]);
    return {count,pages:sel.options.length,second:second[1]};
  },'manyAxes368');
  const v=await wait(async()=>{const w=await current();return w?.fields[33]===count.second&&w});
  if(v.summary.n!==77||v.options.axisPage!==2||v.summary.axes.length!==count.count||v.summary.axisRange.start!==31)throw Error(JSON.stringify(count));
  const id=v.id;
  if(capture)await capture('second','.m20 [data-handle="1"]');
  const update=async o=>(await call('geoda_view_update',{epoch,id,...o})).view;
  if(await update({axisPage:count.pages+1}).then(()=>true,()=>false))throw Error('Invalid page');
  const last=await update({axisPage:count.pages,standard:true});
  if(last.summary.axisRange.end!==count.count||last.summary.axes[33].field!==count.second)throw Error('Last page');
  const png=await call('geoda_plot_image',{epoch,id,part:'plot'});
  if(png.height<=400||png.height>6000)throw Error('PNG '+png.height);
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  const restored=await wait(current);
  if(restored.options.axisPage!==count.pages||restored.fields.join()!==last.fields.join()||!restored.options.standard)throw Error('Restored axes');
  const small=await call('geoda_view_update',{epoch:(await state()).epoch,id:restored.id,fields:restored.fields.slice(0,4)});
  if(small.view.summary.axisRange.total!==1||small.view.summary.axes.length!==4)throw Error('Page reset');
  return {...count,range:last.summary.axisRange,exportHeight:png.height};
}
module.exports={manyAxes};
