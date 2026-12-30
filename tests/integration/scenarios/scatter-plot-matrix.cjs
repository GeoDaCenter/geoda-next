// GeoDa Vol. I §7.4. Exercise the picker, not just programmatic view creation.
async function matrix({toolbar,call,drive,capture,save,reopen}){
  const wait=async(f,label)=>{
    for(let i=0;i<600;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('Matrix: '+(label||f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  await toolbar(()=>{
    if(location.protocol==='file:')localStorage.setItem('geoda-next.language','zh');
    document.querySelector('[data-tool=matrix]').click();
  });
  const draft=await drive('study',async()=>{
    const root=()=>document.querySelector('.mx19'),q=s=>root()?.querySelector(s);
    const wait=async f=>{
      for(let i=0;i<280;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+root()?.innerText.slice(-200));
    };
    const field=(s,value,dbl=false)=>{
      const el=q('[data-matrix-control="'+s+'"]');
      el.value=value;
      el.dispatchEvent(new Event('change',{bubbles:true}));
      if(dbl)el.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));
    };
    const values=()=>Array.from(q('[data-matrix-control=Include]').options,o=>o.value).join();
    await wait(()=>q('.mx-dual'));
    if(q('canvas')||values())throw Error('Unrequested preview');
    if(window.study&&q('.mx-dlg strong').innerText!=='散点图矩阵变量增删')throw Error('Chinese picker');
    field('Variables','ppov_20');
    await wait(()=>q('[data-matrix-control="Add variable"]:enabled'));
    q('[data-matrix-control="Add variable"]').click();
    await wait(()=>values()==='ppov_20');
    q('[data-matrix-done]').click();
    await wait(()=>!q('.mx-dual')&&q('.xp-empty')?.textContent.includes('ppov_20'));
    q('[data-matrix-variables]').click();
    await wait(()=>q('.mx-dual'));
    field('Variables','ALTID',true);
    await wait(()=>values()==='ppov_20,ALTID'&&q('canvas'));
    q('[data-step="-1"]').click();
    await wait(()=>values()==='ALTID,ppov_20');
    q('[data-step="1"]').click();
    await wait(()=>values()==='ppov_20,ALTID');
    q('[data-matrix-control="Remove variable"]').click();
    await wait(()=>values()==='ppov_20'&&!q('canvas'));
    for(const v of ['pfood_20','c_ptot12','ALTID']){
      field('Variables',v,true);
      await wait(()=>values().endsWith(v));
    }
    const ordered=values();
    q('[data-matrix-done]').click();
    await wait(()=>!q('.mx-dual')&&q('canvas')&&root().dataset.matrixSize==='4');
    return ordered;
  },'matrix163');
  const names=['ppov_20','pfood_20','c_ptot12','ALTID'];
  if(draft!==names.join())throw Error(draft);
  const current=async()=> (await state()).windows.find(w=>w.kind==='matrix'&&w.ready);
  await wait(current);
  const first=await current();
  if(first.fields.join()!==draft||first.options.regimes||first.options.intervals!==23)throw Error(JSON.stringify(first));
  const raw=await call('geoda_matrix_cells',{epoch,id:first.id});
  const expected=[.375,-.447,.008,.243,-.033,-.007,-.272,-.031,-.002,10.859,-14.824,-5.593];
  if(raw.total!==12||raw.cells.some((c,i)=>Math.abs(c.value-expected[i])>.000501||c.n!==570)||
    raw.cells.filter(c=>c.p<.01).length!==10)throw Error(JSON.stringify(raw.cells));
  if(capture)await capture('matrix');
  await drive('study',async()=>{
    const root=document.querySelector('.mx19'),q=s=>root.querySelector(s);
    const wait=async f=>{
      for(let i=0;i<280;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+root.innerText.slice(-260));
    };
    async function menu(page){
      q('canvas').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,button:2,cancelable:true}));
      await wait(()=>q('.lisa-actions:not([hidden])'));
      q('[data-submenu="'+page+'"]').click();
      await wait(()=>q('[data-back]'));
    }
    q('[data-matrix-variables]').click();
    await wait(()=>q('.mx-dual'));
    const include=q('[data-matrix-control=Include]');
    include.value='ALTID';
    include.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));
    await wait(()=>include.options.length===3);
    q('[data-matrix-cancel]').click();
    await wait(()=>root.dataset.matrixSize==='4');
    await menu('View');
    q('[data-precision=axes]').click();
    await wait(()=>q('dialog[open]'));
    const digits=q('[name=digits]');
    if(digits.value!=='1'||q('[name=fixedPoint]').checked)throw Error('Axis defaults');
    digits.value='2';
    q('[name=fixedPoint]').click();
    q('dialog button[type=submit]').click();
    await wait(()=>!q('dialog'));
    await menu('Smoother');
    q('[data-edit-lowess]').click();
    await wait(()=>q('dialog[open]'));
    q('[data-lowess-reset]').click();
    await wait(()=>q('[name=span]').value==='0.2');
    const span=q('[name=span]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(span,'0.6');
    span.dispatchEvent(new Event('input',{bubbles:true}));
    await wait(()=>span.value==='0.6');
    q('dialog button[type=submit]').click();
    await wait(()=>!q('dialog'));
    await menu('Smoother');
    q('[data-matrix-option=linear]').click();
    q('[data-matrix-option=lowess]').click();
    await wait(()=>root.dataset.curves==='12');
    await menu('View');
    q('[data-matrix-option=slopes]').click();
    await wait(()=>root.dataset.slopes==='false');
    await menu('Save & Export');
    if(window.study)q('[data-save-matrix]').click();
    else{
      const prev=HTMLAnchorElement.prototype.click,create=URL.createObjectURL;
      let pending;
      URL.createObjectURL=blob=>{pending=blob;return create.call(URL,blob)};
      try{
        HTMLAnchorElement.prototype.click=function(){if(!this.download.endsWith('.png'))throw Error('PNG filename')};
        q('[data-save-matrix]').click();
        await wait(()=>pending);
        const b=await pending;
        if(b.size<1800||b.type!=='image/png')throw Error('PNG');
      }finally{HTMLAnchorElement.prototype.click=prev;URL.createObjectURL=create}
    }
  },'matrix163');
  await wait(async()=>{const w=await current();return w?.summary.curves===12&&w.options.axisFixed&&!w.options.slopes});
  const fit=await current();
  if(fit.options.span!==.6||fit.options.linear||fit.options.axisDigits!==2)throw Error(JSON.stringify(fit));
  const {view}=await call('geoda_view_update',{epoch,id:first.id,standard:true,lowess:false,linear:true,slopes:true});
  const z=await call('geoda_matrix_cells',{epoch,id:view.id});
  for(const c of z.cells)if(Math.abs(c.value-z.cells.find(d=>c.row===d.col&&c.col===d.row).value)>1e-10)throw Error('Correlation');
  if(!z.standard||Math.abs(z.cells[0].value-.301412)>1e-6)throw Error('Fig 7.17');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  await wait(current,'restored matrix');
  const restored=await current();
  if(restored.fields.join()!==draft||!restored.options.axisFixed||restored.options.axisDigits!==2||
    !restored.options.standard||restored.id===first.id)throw Error('Restore '+JSON.stringify(restored));
  return {draft,slopes:raw.cells.map(c=>c.value),curves:fit.summary.curves,correlation:z.cells[0].value,restored:true};
}
module.exports={matrix};
