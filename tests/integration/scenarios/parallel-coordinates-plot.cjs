// GeoDa Vol. I §8.5. Exercise the picker, not just programmatic view creation.
async function pcp({toolbar,call,drive,capture,save,reopen}){
  const wait=async(f,label)=>{
    for(let i=0;i<600;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('Bubble: '+(label||f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  await toolbar(()=>{
    if(location.protocol==='file:')localStorage.setItem('geoda-next.language','zh');
    document.querySelector('[data-tool=pcp]').click();
  });
  const renderer=await drive('study',async()=>{
    const q=s=>document.querySelector('.m20 '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+document.querySelector('.m20')?.innerText.slice(-320));
    };
    await wait(()=>q('[data-variables40][open]'));
    const include=()=>Array.from(q('[data-pcp-list="1"]').options,o=>o.value);
    const transfer=(name,from=0,action='dblclick')=>{
      const l=q('[data-pcp-list="'+from+'"]');
      const o=Array.from(l.options).find(x=>x.value===name);
      l.value=name;l.dispatchEvent(new Event('change',{bubbles:true}));
      if(action==='dblclick')o.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));
      else q('[data-transfer="'+action+'"]').click();
    };
    if(include().length||!q('[data-variable-ok]').disabled)throw Error('Initial include');
    if(window.study&&q('h2').innerText!=='平行坐标图')throw Error('Chinese title');
    transfer('peduc_20',0,'Include selected');
    await wait(()=>include().length===1);
    if(!q('[data-variable-ok]').disabled)throw Error('Accepted one axis');
    transfer('pepov_20');
    await wait(()=>!q('[data-variable-ok]').disabled);
    transfer('pepov_20',1);
    await wait(()=>include().length===1);
    for(const field of ['pserv_20','pepov_20','pss_20']){
      transfer(field);await wait(()=>include().at(-1)===field);
    }
    q('[data-variable-ok]').click();
    await wait(()=>q('canvas')?.dataset.visible==='570'&&q('[data-themeless]'));
    q('[data-plot-variables]').click();
    await wait(()=>q('dialog[open]'));
    q('[data-transfer="Exclude all"]').click();
    await wait(()=>include().length===0);
    q('[data-transfer="Include all"]').click();
    await wait(()=>include().length>32&&q('[data-variable-ok]').disabled);
    q('[data-variable-cancel]').click();
    await wait(()=>!q('dialog')&&q('canvas')?.dataset.renderer==='webgpu');
    return q('canvas').dataset.renderer;
  },'pcp166');
  const current=async()=> (await state()).windows.find(w=>w.kind==='pcp'&&w.ready);
  await wait(current);
  const first=await current(),id=first.id;
  const axes=first.summary.axes;
  if(first.options.digits!==4||axes.length!==4||axes[0].mean.toFixed(4)!=='30.7288'||axes[0].sd.toFixed(4)!=='10.3429'||
    axes[3].sd.toFixed(4)!=='11.5710')throw Error(JSON.stringify(axes));
  if(capture)await capture('pcp');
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
    await menu('Data');
    q('[data-pcp-standard]').click();
    await wait(()=>q('[data-pcp-outliers]'));
    q('[data-handle="2"]').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowUp',bubbles:true}));
    await wait(()=>q('[data-handle="1"]')?.previousElementSibling?.dataset.axis68==='pepov_20'&&root.getAttribute('aria-busy')==='false');
    await menu('View');
    q('[data-precision=pcp]').click();
    await wait(()=>q('[name=digits]'));
    q('[name=digits]').value='3';
    q('[name=fixedPoint]').click();
    q('dialog button[type=submit]').click();
    await wait(()=>!q('dialog'));
    await menu('Classification Themes');
    const method=q('[data-setting="Classification Themes"]');method.value='stddev';
    method.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>q('[data-multi-class]')?.dataset.count==='11');
    q('[data-axis68=pepov_20]').click();
    await wait(()=>q('[data-multi-class="5"]')?.dataset.count==='21');
    q('[data-multi-class="5"]').click();
    await wait(()=>q('canvas').dataset.selected==='21');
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
  },'pcp166');
  await wait(async()=> (await state()).selectedCount===21,'linked region');
  const fit=await current();
  if(capture)await capture('classified');
  if(fit.options.colorField!=='pepov_20'||fit.fields[1]!=='pepov_20'||!fit.options.standard||!fit.options.displayFixed)throw Error(JSON.stringify(fit));
  const sel=await call('geoda_class_select',{id,epoch,mode:'toggle',revision:(await state()).revision,categories:[6]});
  if(sel.selectedCount||sel.matched!==21)throw Error('Brush');
  await call('geoda_view_update',{id,epoch,legendBackground:'#133d52',displayDigits:2,scientific:true});
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  await wait(current,'restored pcp');
  const restored=await current();
  if(restored.fields.join()!==fit.fields.join()||!restored.options.scientific||restored.options.digits!==3||
    restored.options.legendBackground!=='#133d52'||restored.id===id)throw Error('Restored '+JSON.stringify(restored));
  const written=await call('geoda_view_save_categories',{epoch:(await state()).epoch,id:restored.id,field:'PCP_CAT'});
  if(written.rows!==570)throw Error('Categories');
  return {renderer,axes,selected:sel.matched,order:fit.fields,counts:fit.summary.counts,restored:true};
}
module.exports={pcp};
