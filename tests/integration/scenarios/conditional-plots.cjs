// GeoDa Vol. I §8.4. Exercise the picker, not just programmatic view creation.
async function conditional({menu,toolbar,call,drive,capture,save,reopen}){
  const wait=async(f,label)=>{
    for(let i=0;i<600;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('Conditional: '+(label||f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Explore','conditional-scatter');
  }else{
    await toolbar(()=>document.querySelector('[data-tool=conditional]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=conditional-scatter]')));
    await toolbar(()=>document.querySelector('[data-command=conditional-scatter]').click());
  }
  await drive('study',async()=>{
    const q=s=>document.querySelector('.m20 '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+document.querySelector('.m20')?.innerText.slice(-320));
    };
    await wait(()=>q('[data-variables40][open]'));
    if(window.study&&q('h2').innerText!=='条件散点图变量')throw Error(q('h2').innerText);
    const select=(i,v)=>{
      const el=q('[data-variable="'+i+'"]');el.value=v;
      el.dispatchEvent(new Event('change',{bubbles:true}));
    };
    select(0,'');select(1,'');
    await wait(()=>q('[data-variable-ok]').disabled);
    for(const [i,v] of ['pch12','ALTID','peduc_20','pfood_20'].entries())select(i,v);
    q('[data-variable-ok]').click();
    await wait(()=>q('[data-panel="8"]'));
    if(!q('[data-panel="0"]').disabled||q('[data-panel="1"]').disabled)throw Error('Tied cells');
  },'conditional167');
  const current=async()=> (await state()).windows.find(w=>w.kind==='conditional'&&w.ready);
  await wait(current);
  const first=await current(),id=first.id;
  const {cells,counts}=first.summary;
  if(counts.join()!=='0,190,0,0,191,0,0,189,0'||cells.filter(c=>c.count).map(c=>c.slope.toFixed(3)).join()!=='0.389,0.341,0.348')throw Error(JSON.stringify(first));
  if(capture)await capture('scatter');
  const update=async args=>(await call('geoda_view_update',{id,epoch,...args})).view;
  const unique=await update({hm:'unique',lowess:true,span:.4,iterations:2,delta:.1});
  if(unique.summary.counts.join()!=='109,81,46,145,64,125'||unique.options.smoother.span!==.4)throw Error(JSON.stringify(unique));
  const linked=await call('geoda_class_select',{epoch,id,revision:(await state()).revision,categories:[2],mode:'replace'});
  if(linked.selectedCount!==81)throw Error('Top-right cell');
  const vertical=await update({hm:'none',fields:['ALTID','peduc_20','pfood_20']});
  if(vertical.summary.cols!==1||vertical.summary.rows!==3)throw Error('One column');
  const box=await update({facet:'box',fields:['Region','pheal_20'],hm:'unique',vm:'none',hinge:1.5});
  const medians=box.summary.cells.map(c=>c.median);
  if(medians.join()!=='15.8,22.4,24.9,19.7,27.65,18.35,18.5,35.8')throw Error('Box medians '+medians);
  if(capture){
    await drive('study',async()=>{
      for(let i=0;i<240;i++){
        const panels=document.querySelectorAll('.m20[aria-busy=false] [data-median]');
        if(panels.length===8&&+panels[7].dataset.median===35.8){
          await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())));
          return;
        }
        await new Promise(r=>setTimeout(r,20));
      }
      throw Error('Missing rendered box plots');
    },'conditional167');
    await capture('box');
  }
  const hist=await update({facet:'histogram'});
  if(hist.summary.edges.length!==8)throw Error('Default intervals');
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
    await menu();
    q('[data-choose-intervals]').click();
    await wait(()=>q('[name=intervals]'));
    q('[name=intervals]').value='10';q('dialog button[type=submit]').click();
    await wait(()=>!q('dialog'));
  },'conditional167');
  await wait(async()=>(await current())?.summary.edges?.length===11,'Histogram');
  const result=(await current()).summary;
  if(result.cells.some(c=>c.frequencies.length!==10||c.frequencies.reduce((a,b)=>a+b,0)!==c.count))throw Error('Shared bins');
  if(capture)await capture('histogram');
  const map=await update({facet:'map',hm:'geoquantile',vm:'geoquantile',hk:2,vk:2,theme:'box15',
    fields:['peduc_20','pheal_20','ppov_20'],shape:'circle',outlines:false,boundary:true});
  if(map.summary.counts.join()!=='151,136,130,153')throw Error(JSON.stringify(map));
  if(capture)await capture('map');
  await drive('study',async()=>{
    const root=document.querySelector('.m20'),q=s=>root.querySelector(s);
    const wait=async f=>{
      for(let i=0;i<280;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+root.innerText.slice(-260));
    };
    async function menu(page){
      q('svg[data-micromap]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,button:2,cancelable:true}));
      await wait(()=>q('.lisa-actions:not([hidden])'));
      if(!page)return;
      q('[data-submenu="'+page+'"]').click();
      await wait(()=>q('[data-back]'));
    }
    await wait(()=>q('[data-micromap]'));
    if(root.querySelectorAll('path[data-slot]').length!==570)throw Error('Missing geometry');
    await menu('Color');
    q('[data-map-boundary]').click();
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
  },'conditional167');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  await wait(current,'restored conditional');
  const restored=await current();
  if(restored.summary.counts.join()!==map.summary.counts.join()||restored.options.boundary||
    restored.options.shape!=='circle'||restored.id===id)throw Error('Restore '+JSON.stringify(restored));
  const written=await call('geoda_view_save_categories',{epoch:(await state()).epoch,id:restored.id,field:'MAP_CAT'});
  if(written.rows!==570)throw Error('Categories');
  return {counts,unique:unique.summary.counts,selected:linked.selectedCount,medians,peak:result.peak,map:map.summary.counts,restored:true};
}
module.exports={conditional};
