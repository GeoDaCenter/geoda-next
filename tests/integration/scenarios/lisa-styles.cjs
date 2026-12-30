async function lisaStyles({call,toolbar,menu,drive,capture}){
  const start=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>{localStorage.setItem('geoda-next.language','zh');window.dispatchEvent(new Event('geoda-next.language'))});
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<300;i++){
      const r=await f();if(r)return r;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error(String(f));
  };
  const second=await call('geoda_layer_add',{epoch:start,name:'Carjackings'});
  const {epoch}=await call('geoda_layer_add',{epoch:second.epoch,name:'ChicagoCCA'});
  await call('geoda_weights',{epoch,action:'create',kind:'queen',name:'Queen296'});
  const {view}=await call('geoda_view_open',{epoch,kind:'lisa26',fields:['TOT_POP'],weights:'Queen296',cluster:true,significance:true});
  const {id}=await wait(async()=>(await state()).windows.find(w=>w.sourceId===view.id&&w.ready));
  const {layers}=await state();
  const [points,area,current]=['Carjackings','ChicagoCCA',null].map(name=>layers.find(l=>name?!l.active&&l.name===name:l.active));
  const edit=(l,args)=>call('geoda_map_layer',{index:l.index,layerId:l.layerId,...args});
  for(const [layer,args] of [[area,{radius:4}],[points,{boundary:true}],[current,{outline:'#123456'}],[points,{layerId:'old',radius:1}],[points,{radius:33}]]){
    let rejected=false;
    try{await edit(layer,args)}catch{rejected=true}
    if(!rejected)throw Error('Invalid style '+JSON.stringify(args));
  }
  const png=()=>call('geoda_lisa_map',{epoch,id,map:'significance',output:'png'});
  await call('geoda_layer_settings',{epoch});
  const title=await drive('layerSettings',async()=>{
    const q=s=>document.querySelector(s);
    const wait=async f=>{for(let i=0;i<250;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
    const open=async()=>{
      q('[data-name=Carjackings]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
      await wait(()=>q('#layer-menu-radius'));q('#layer-menu-radius').click();
      await wait(()=>q('#point-radius[open]'));return q('#point-radius input');
    };
    await wait(()=>q('[data-name=Carjackings]'));
    const field=await open(),title=q('#radius-title').textContent;
    if(field.value!=='2')throw Error('Initial radius '+field.value);
    q('#radius-close').click();await wait(()=>!q('#point-radius'));
    const el=await open();
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'3');
    el.dispatchEvent(new Event('input',{bubbles:true}));
    await new Promise(requestAnimationFrame);
    q('#point-radius button[type=submit]').click();
    await wait(()=>!q('#point-radius')&&q('#overlay-radius')?.value==='3');
    q('#layer-settings-close').click();
    return title;
  },'layerDialog244:radius');
  if(title!==(menu?'更改点半径':'Change Point Radius'))throw Error(title);
  await call('geoda_map_layer',{index:current.index,opacity:0});
  await edit(area,{boundary:true,outline:'#e00078'});
  await edit(points,{fill:'#1681ad',outlines:false});
  const picture=await wait(async()=>{const r=await png();return r.layersReady&&r.layers[area.index].appearance?.boundary&&r.layers[points.index].appearance?.radius===3&&r});
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-linked-lisa] '+s);
    for(let j=0;j<200;j++){
      if(q('[data-lisa-boundary] filter')&&q('path[data-slot]')?.getAttribute('fill-opacity')==='0'&&q('[data-lisa-layer=Carjackings] circle')?.getAttribute('r')==='3')return;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error('Overlay styles');
  },'lisaStyles296');
  await call('geoda_map_layer',{index:current.index,visible:false});
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-linked-lisa] '+s);
    for(let j=0;j<200&&q('path[data-slot]');j++)await new Promise(r=>setTimeout(r,20));
    if(q('path[data-slot]'))throw Error('Still painted');
    const svg=q('.lm-canvas svg'),{x,y,width:w,height:h}=svg.getBoundingClientRect();
    for(const evt of ['pointerdown','pointermove','pointerup']){
      const t=evt==='pointerdown' ? .08 : .92;
      svg.dispatchEvent(new PointerEvent(evt,{pointerId:4,bubbles:true,clientX:x+t*w,clientY:y+t*h,button:0}));
    }
  },'lisaStyles296');
  const count=await wait(async()=>(await state()).selectedCount);
  if(count>77)throw Error('Overlay took selection');
  if(capture)await capture('boundary','[data-linked-lisa]');
  await edit(area,{resetStyle:true});
  const restored=await wait(async()=>{const v=await png();return !v.layers[area.index].appearance&&v});
  if(picture.base64===restored.base64)throw Error('PNG missing overlay');
  return {title,selected:count,radius:picture.layers[points.index].appearance.radius,boundary:picture.layers[area.index].appearance.boundary};
}
module.exports={lisaStyles};
