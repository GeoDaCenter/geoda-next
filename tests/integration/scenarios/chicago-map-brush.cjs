async function mapBrush({call,toolbar,drive,menu,capture}){
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<420;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  const name='Rook501';
  await call('geoda_weights',{epoch,action:'create',name,kind:'rook'});
  const {rows:[core]}=await call('geoda_weights',{epoch,action:'inspect',name,includeNeighbors:true,limit:1});
  const mask=new Set([core.key,...core.ids]);
  const {view}=await call('geoda_view_open',{epoch,kind:'mapView',fields:['TOT_POP'],style:'geoquantile',k:4,camera:[.5,.5,1.5]});
  const id=view.id;
  const brush=async(shape,bounds,revision)=>call('geoda_spatial_select',{epoch,id,shape,bounds,revision:revision??(await state()).revision});
  const start=await state();
  if(await brush('line',[-.5,.5,.5,.5]).then(()=>true,()=>false))throw Error('Outside layout');
  const counts={};
  for(const [shape,bounds] of [['circle',[.5,.5,.63,.54]],['line',[.35,.25,.66,.73]],['rectangle',[.62,.63,.41,.36]]]){
    const api=await brush(shape,bounds);
    if(shape!=='line'&&(!api.selectedCount||api.selectedCount===77))throw Error('Brush extent');
    if(shape==='circle'&&await brush(shape,bounds,start.revision).then(()=>true,()=>false))throw Error('Old revision');
    await call('geoda_selection_tool',{epoch,revision:api.revision,mode:'clear'});
    const marked=await drive('study',async step=>{
      const [_,shape,coords]=step.split(':'),[a,b,c,d]=coords.split(',').map(Number);
      const root=document.querySelector('[data-study=mapView]'),q=s=>root.querySelector(s);
      const wait=async f=>{
        for(let i=0;i<220;i++){if(f())return;await new Promise(r=>setTimeout(r,25))}
        throw Error(String(f)+' '+root.innerText.slice(-180));
      };
      const svg=q('svg[data-panel]');
      svg.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:215,clientY:157}));
      await wait(()=>q('[data-submenu="Selection Shape"]'));
      q('[data-submenu="Selection Shape"]').click();
      await wait(()=>q('[data-lisa-shape='+shape+']'));
      q('[data-lisa-shape='+shape+']').click();
      await wait(()=>!q('[data-lisa-shape='+shape+']')||q('[data-lisa-shape='+shape+']').getAttribute('aria-pressed')==='true');
      const pointer=(type,x,y)=>{
        const p=new DOMPoint(x*620,y*500).matrixTransform(svg.getScreenCTM());
        svg.dispatchEvent(new PointerEvent(type,{pointerId:7,button:0,bubbles:true,clientX:p.x,clientY:p.y}));
      };
      pointer('pointerdown',a,b);pointer('pointermove',c,d);pointer('pointerup',c,d);
      await wait(()=>q('[data-brush=held]'));
      return q('[data-brush=held]').tagName;
    },'mapBrush501:'+shape+':'+bounds.join());
    if(marked!==(shape==='rectangle'?'rect':shape))throw Error(marked);
    const ui=await wait(async()=>{const s=await state();return s.windows.find(w=>w.id===id)?.options.shape===shape&&s.selectedCount===api.selectedCount&&s});
    if(ui.selectedKeys.join()!==api.selectedKeys.join())throw Error(shape+' keys');
    counts[shape]=ui.selectedCount;
  }
  await call('geoda_selection_tool',{epoch,revision:(await state()).revision,mode:'clear'});
  const act=step=>drive('study',async step=>{
    const empty=step.endsWith(':empty');
    const root=document.querySelector('[data-study=mapView]');
    const q=s=>root?.querySelector(s);
    const wait=async f=>{
      for(let i=0;i<350;i++){if(q('[role=alert]'))throw Error(q('[role=alert]').textContent);
        if(f())return;await new Promise(r=>setTimeout(r,24))}
      throw Error(String(f)+' '+root?.innerText.slice(-210));
    };
    if(step.endsWith(':apply')){q('#weights22-save-count').click();return}
    await wait(()=>q('svg[data-panel]'));
    q('svg[data-panel]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:222,clientY:140}));
    await wait(()=>q('[data-map-selection]:enabled'));
    q('[data-map-selection]').click();
    await wait(()=>q('dialog[data-study-selection][open]'));
    const yes=q('[data-count-yes]'),no=q('[data-count-no]'),box=q('[data-include-neighbors]');
    if(q('#weights22-count-field').value!=='SELECTED'||yes.value!=='1'||no.value!=='0'||box.checked||box.disabled!==empty)throw Error('Defaults');
    const toggle=no.parentNode.querySelector('input[type=checkbox]');
    toggle.click();
    await wait(()=>no.disabled);
    if(empty){
      q('[data-study-selection] button[type=button]').click();
      await wait(()=>!q('[data-study-selection]'));
      return;
    }
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(yes,'2.5');
    yes.dispatchEvent(new Event('input',{bubbles:true}));
    box.click();
    await wait(()=>Number(q('[data-included]').dataset.included)>1&&!q('#weights22-save-count').disabled);
    return Number(q('[data-included]').dataset.included);
  },'mapBrush501:'+step);
  await act('empty');
  const s=await state();
  if(s.epoch!==epoch||s.selectedCount!==0)throw Error('Cancel');
  await call('geoda_selection',{epoch,revision:s.revision,keys:[core.key],mode:'replace'});
  const updated=await call('geoda_view_update',{epoch,id,shape:'line'});
  if(updated.view.options.shape!=='line'||updated.view.options.camera[2]!==1.5)throw Error('Map reset');
  const count=await act('mark');
  if(count!==mask.size)throw Error('Wrong neighborhood');
  if(capture)await capture('save','[data-study-selection][open]');
  await act('apply');
  const next=await wait(async()=>{
    try{const s=await state();return s.epoch!==epoch&&s}
    catch(e){if(!/StaleEpoch|Workspace is busy/.test(e.message))throw e}
  });
  if(next.selectedCount!==1)throw Error('Changed selection');
  epoch=next.epoch;
  const saved=await call('geoda_selection_save',{epoch,revision:next.revision,field:'MASK501',kind:'number',selected:'2.5',neighborWeights:name});
  const {rows}=await call('geoda_table_read',{epoch:saved.epoch,fields:['SELECTED','MASK501'],limit:100});
  if(rows.length!==77||rows.some(({key,values:[a,b]})=>a!==b||a!==(mask.has(key)?2.5:null)))throw Error('Assignment '+JSON.stringify(rows.slice(0,3)));
  return {counts,count,rows:rows.length};
}
module.exports={mapBrush};
