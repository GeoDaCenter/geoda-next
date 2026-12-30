// GeoDa Vol. I §8.3. Exercise the picker, not just programmatic view creation.
async function cube({toolbar,call,drive,capture,save,reopen}){
  const wait=async(f,label)=>{
    for(let i=0;i<600;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('Cube: '+(label||f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  await toolbar(()=>{
    if(location.protocol==='file:')localStorage.setItem('geoda-next.language','zh');
    document.querySelector('[data-tool="3d"]').click();
  });
  const renderer=await drive('study',async()=>{
    const q=s=>document.querySelector('.m20 '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+document.querySelector('.m20')?.innerText.slice(-320));
    };
    await wait(()=>q('[data-variables40][open]'));
    if(window.study&&q('h2').innerText!=='三维散点图变量')throw Error(q('h2').innerText);
    const select=(i,v)=>{
      const el=q('[data-variable="'+i+'"]');el.value=v;
      el.dispatchEvent(new Event('change',{bubbles:true}));
    };
    select(0,'peduc_20');select(1,'pserv_20');select(2,'pepov_20');
    q('[data-variable-ok]').click();
    const canvas=()=>q('canvas[data-layer=fallback]');
    await wait(()=>canvas()?.dataset.visible==='570'&&canvas().dataset.renderer!=='pending');
    if(!q('[data-points]').checked||!q('[data-cube-axis=center0]').disabled)throw Error('Defaults');
    q('[data-project="2"]').click();
    q('[data-points]').click();
    await wait(()=>canvas().dataset.visible==='0'&&q('[data-project="2"]').checked);
    q('[data-points]').click();
    await wait(()=>canvas().dataset.visible==='570');
    q('[data-cube-page="1"]').click();
    await wait(()=>q('.cube165 select'));
    const quality=q('.cube165 select');quality.value='2';quality.dispatchEvent(new Event('change',{bubbles:true}));
    q('[data-cube-page="0"]').click();
    await wait(()=>q('[data-cube-select]'));
    q('[data-cube-select]').click();
    await wait(()=>q('[data-cube-axis=size0]')?.value==='0.1');
    for(const key of ['size0','size1','size2','center0','center1','center2']){
      const el=q('[data-cube-axis="'+key+'"]');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,key.startsWith('size')?'.2':'-.4');
      el.dispatchEvent(new Event('input',{bubbles:true}));
      await new Promise(requestAnimationFrame);
    }
    await wait(()=>canvas().dataset.selected==='21'&&q('.cube165').dataset.editing==='false');
    canvas().dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));
    await wait(()=>document.querySelector('.m20').innerText.includes('5°'));
    return canvas().dataset.renderer;
  },'cube165');
  const current=async()=> (await state()).windows.find(w=>w.kind==='3d'&&w.ready);
  await wait(async()=> (await current())?.options.angles[0]===5,'rotated box');
  const first=await current(),id=first.id;
  if(!first.options.rotate||first.options.projectTo.join()!=='2'||first.options.quality!==2)throw Error(JSON.stringify(first));
  const before=await state();
  const toggle=await call('geoda_cube_select',{epoch,id,revision:before.revision,mode:'toggle'});
  if(toggle.matched!==21||toggle.selectedCount!==0)throw Error('3D membership disagrees');
  const changed=await call('geoda_view_update',{epoch,id,angles:[-8,75],zoom:.77,highlight:'#ffee11',background:'#090a0b'});
  const selected=await call('geoda_cube_select',{epoch,id,revision:toggle.revision,mode:'replace'});
  if(selected.selectedCount!==21||selected.selectedKeys.join()!==before.selectedKeys.join())throw Error('3D keys');
  await wait(()=>drive('study',()=>document.querySelector('.m20 canvas')?.dataset.selected==='21','cube165'),'linked cube redraw');
  if(capture)await capture('cube');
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
  },'cube165');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  await wait(current,'restored cube');
  const restored=await current();
  if(restored.options.brushCenter.join()!=='-0.4,-0.4,-0.4'||restored.options.highlight!=='#ffee11'||
    restored.options.zoom!==.77||restored.id===id)throw Error(JSON.stringify(restored));
  const {view}=await call('geoda_view_update',{epoch:(await state()).epoch,id:restored.id,clearBox:true,distances:true});
  if(view.options.brushSize||view.summary.pairs!==3)throw Error('Clear or distances');
  return {renderer,bounds:first.summary.bounds,selected:selected.selectedCount,pairs:view.summary.pairs,restored:true};
}
module.exports={cube};
