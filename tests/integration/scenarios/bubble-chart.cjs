// GeoDa Vol. I §8.3. Exercise the picker, not just programmatic view creation.
async function bubble({toolbar,call,drive,capture,save,reopen}){
  const wait=async(f,label)=>{
    for(let i=0;i<600;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('Bubble: '+(label||f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  await toolbar(()=>{
    if(location.protocol==='file:')localStorage.setItem('geoda-next.language','zh');
    document.querySelector('[data-tool=bubble]').click();
  });
  const counts=await drive('study',async()=>{
    const q=s=>document.querySelector('.m20 '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+document.querySelector('.m20')?.innerText.slice(-320));
    };
    await wait(()=>q('[data-variables40][open]'));
    if(window.study&&q('h2').innerText!=='气泡图变量')throw Error(q('h2').innerText);
    const select=(i,v)=>{
      const el=q('[data-variable="'+i+'"]');el.value=v;
      el.dispatchEvent(new Event('change',{bubbles:true}));
    };
    select(0,'peduc_20');select(1,'pserv_20');select(2,'pfood_20');
    select(3,'Region');select(2,'pepov_20');
    await wait(()=>q('[data-variable="3"]').value==='pepov_20');
    q('[data-variable-ok]').click();
    await wait(()=>q('[data-multi-class="5"]')&&q('canvas'));
    const counts=Array.from(document.querySelectorAll('.m20 [data-multi-class]'),el=>+el.dataset.count);
    if(counts.join()!=='0,90,225,152,82,21')throw Error('Fig. 8.8 '+counts);
    q('canvas').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,button:2,cancelable:true}));
    await wait(()=>q('[data-adjust-bubble]'));
    q('[data-adjust-bubble]').click();
    await wait(()=>q('[data-bubble-scale]'));
    const scale=q('[data-bubble-scale]');
    const set=v=>{
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(scale,v);
      scale.dispatchEvent(new Event('input',{bubbles:true}));
    };
    set('.05');
    await wait(()=>q('dialog output').textContent==='5%');
    q('[data-size-reset]').click();
    await wait(()=>scale.value==='1');
    set('.45');q('dialog button[type=submit]').click();
    await wait(()=>!q('dialog'));
    return counts;
  },'bubble164');
  const current=async()=> (await state()).windows.find(w=>w.kind==='bubble'&&w.ready);
  await wait(async()=>(await current())?.options.scale===.45,'fitted bubble chart');
  const first=await current(),id=first.id;
  if(first.summary.counts.join()!==counts.join())throw Error('Class counts');
  if(capture)await capture('bubble');
  const selected=await call('geoda_class_select',{epoch,id,revision:(await state()).revision,mode:'replace',categories:[6]});
  if(selected.matched!==21||selected.selectedCount!==21)throw Error('Class selection');
  await drive('study',async()=>{
    const root=document.querySelector('.m20'),q=s=>root.querySelector(s);
    const wait=async f=>{
      for(let i=0;i<280;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+root.innerText.slice(-260));
    };
    async function menu(page){
      q('canvas').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,button:2,cancelable:true}));
      await wait(()=>q('.lisa-actions:not([hidden])'));
      if(!page)return;
      q('[data-submenu="'+page+'"]').click();
      await wait(()=>q('[data-back]'));
    }
    q('aside').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,button:2,cancelable:true}));
    await wait(()=>q('[data-legend-digits]'));
    const legend=q('[data-legend-digits]');legend.value='2';
    legend.dispatchEvent(new Event('change',{bubbles:true}));
    q('dialog button[type=submit]').click();
    await wait(()=>!q('dialog'));
    await menu('View');
    q('[data-origin]').click();
    await menu('Color');
    q('[data-outlines]').click();
    await menu('Save & Export');
    q('[data-save-classes]').click();
    await wait(()=>q('dialog[open]'));
    if(q('[data-save-name]').value!=='CATEGORIES')throw Error('Default categories');
    q('dialog input[type=checkbox]').click();
    await wait(()=>q('dialog button[type=submit]').disabled);
    q('dialog footer button[type=button]').click();
    await wait(()=>!q('dialog'));
    await menu('Save & Export');
    if(window.study)q('[data-save-plot]').click();
    else{
      const prev=HTMLAnchorElement.prototype.click,create=URL.createObjectURL;
      let pending;
      URL.createObjectURL=blob=>{pending=blob;return create.call(URL,blob)};
      try{
        HTMLAnchorElement.prototype.click=function(){if(!this.download.endsWith('.png'))throw Error('PNG filename')};
        q('[data-save-plot]').click();
        await wait(()=>pending);
        const b=await pending;
        if(b.size<1800||b.type!=='image/png')throw Error('PNG');
      }finally{HTMLAnchorElement.prototype.click=prev;URL.createObjectURL=create}
    }
  },'bubble164');
  await wait(async()=>{const o=(await current())?.options;return o&&o.displayDigits===2&&!o.origin&&!o.outlines},'display options');
  const fields=['peduc_20','pserv_20'];
  const changed=await call('geoda_view_update',{epoch,id,fields:[...fields,'ppov_20'],standard:true});
  if(changed.view.options.colorField!=='ppov_20')throw Error('Color must follow size');
  const region=await call('geoda_view_update',{epoch,id,fields,colorField:'Region',theme:'unique'});
  if(region.view.summary.counts.length!==8)throw Error(JSON.stringify(region.view));
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  await wait(current,'restored bubble');
  const restored=await current();
  if(restored.fields.length!==2||restored.options.colorField!=='Region'||restored.options.origin||
    restored.options.outlines||!restored.options.standard||restored.options.scale!==.45||restored.id===id)throw Error('Restore '+JSON.stringify(restored));
  const written=await call('geoda_view_save_categories',{epoch:(await state()).epoch,id:restored.id,field:'REG_CAT'});
  if(written.rows!==570)throw Error('Categories');
  return {counts,selected:selected.matched,region:restored.summary.counts,restored:true,rows:written.rows};
}
module.exports={bubble};
