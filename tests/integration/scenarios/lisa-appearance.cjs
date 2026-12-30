async function lisaAppearance({call,toolbar,menu,drive,capture}){
  const start=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>{localStorage.setItem('geoda-next.language','zh');window.dispatchEvent(new Event('geoda-next.language'))});
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<400;i++){
      const r=await f();if(r)return r;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error(String(f));
  };
  const epoch=start;
  const {view:parent}=await call('geoda_view_open',{epoch,kind:'lisa26',fields:['p_PHA10'],cluster:true,significance:true});
  const {id}=await wait(async()=>(await state()).windows.find(w=>w.sourceId===parent.id&&w.ready));
  const change=appearance=>call('geoda_lisa_navigate',{epoch,id,map:'significance',appearance});
  if(await change({outlines:true,boundary:true}).then(()=>true,()=>false))throw Error('Conflicting outlines');
  const png=()=>call('geoda_lisa_map',{epoch,id,map:'significance',output:'png'});
  const original=await png();
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-linked-lisa] '+s);
    const wait=async f=>{
      for(let i=0;i<250;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f));
    };
    q('.lm-canvas svg').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await wait(()=>q('[data-submenu=color]'));q('[data-submenu=color]').click();
    await wait(()=>q('[data-lisa-outlines]'));
    const toggle=q('[data-lisa-boundary-toggle]');
    if(!toggle.disabled||!q('[data-lisa-outlines]').checked)throw Error('Initial boundary mode');
    q('[data-lisa-outlines]').click();
    await wait(()=>!toggle.disabled);
    toggle.click();
    await wait(()=>q('[data-lisa-boundary] filter')&&q('path[data-slot]').getAttribute('stroke')==='none');
    q('[data-lisa-fill]').click();
    await wait(()=>q('.lm-colors input'));
    const buttons=q('.lm-colors').querySelectorAll('button');
    buttons[1].click();
    await wait(()=>!q('.lm-colors'));
  },'lisaAppearance299');
  const options=await change({background:'#ebf4fa',status:false,shape:'circle'});
  if(!options.appearance.boundary||options.appearance.outlines||(await png()).base64===original.base64)throw Error('Boundary');
  if(capture)await capture('perimeter','[data-linked-lisa]');
  for(const shape of ['circle','line']){
    if(shape==='line')await change({shape,status:true});
    await drive('study',async step=>{
      const q=s=>document.querySelector('[data-linked-lisa] '+s);
      const tag=step.split(':')[1];
      if(!!q('.lisa-summary')!==(tag==='line'))throw Error('Wrong status');
      const svg=q('.lm-canvas svg');
      const pt=(x,y)=>new DOMPoint(x,y).matrixTransform(svg.getScreenCTM());
      const gesture=(name,{x,y})=>svg.dispatchEvent(new PointerEvent(name,{bubbles:true,pointerId:5,button:0,clientX:x,clientY:y}));
      gesture('pointerdown',pt(150,130));gesture('pointermove',pt(397,211));gesture('pointerup',pt(397,211));
      for(let i=0;i<240;i++){
        if(q(tag+'[data-brush]'))return;
        await new Promise(r=>setTimeout(r,20));
      }
      throw Error('Missing '+tag);
    },'lisaAppearance299:'+shape);
  }
  const restore=await change({outlines:true,shape:'rectangle'});
  if(restore.appearance.boundary)throw Error('Boundary still visible');
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-linked-lisa] '+s);
    q('[data-lisa-significance="3"]').click();
    for(let i=0;i<250&&q('[data-lisa-significance="3"]').dataset.selected!=='9';i++)await new Promise(r=>setTimeout(r,25));
    q('[data-lisa-trigger]').click();
    await new Promise(requestAnimationFrame);
    q('[data-linked-selection]').click();
  },'lisaAppearance299');
  const defaults=await drive('table',async()=>{
    const q=id=>document.querySelector('#selection-'+id);
    for(let i=0;i<400;i++){
      if(q('tool')?.dataset.ready==='true'&&q('field')){
        const defaults=[q('field').value,q('yes').value,q('no').value,!!q('include')?.checked];
        q('close').click();return defaults;
      }
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error('No indicator dialog');
  },'indicator');
  if(defaults.join()!=='SELECTED,1,0,false'||(await state()).selectedCount!==9)throw Error('Indicator '+defaults);
  const {revision}=await state();
  const saved=await call('geoda_selection_save',{epoch,revision,field:'SELECTED',kind:'integer',selected:'1',unselected:'0'});
  const rows=await call('geoda_table_read',{epoch:saved.epoch,fields:['SELECTED'],selectedOnly:true,limit:10});
  if(rows.rows.length!==9||rows.rows.some(r=>+r.values[0]!==1)||saved.written!==570)throw Error('Selection save');
  return {defaults,boundary:options.appearance.boundary,saved:saved.written};
}
module.exports={lisaAppearance};
