async function navMap({call,toolbar,source=toolbar,menu,drive,capture,save,reopen}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const wait=async(f,label)=>{
    for(let i=0;i<640;i++){
      const r=await f();if(r)return r;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error(label||String(f));
  };
  const open=args=>call('geoda_view_open',{epoch,kind:'mapView',fields:['TOT_POP'],style:'geoquantile',k:4,...args});
  for(const camera of [[.5,.5,0],[2.5,0,1],[-1,0,25]]){
    if(await open({camera}).then(()=>true,()=>false))throw Error('Invalid camera');
  }
  const {view}=await open({});
  const moved=await drive('study',async()=>{
    const root=document.querySelector('[data-study=mapView]'),q=s=>root.querySelector(s),svg=()=>q('svg[data-panel]');
    const wait=async f=>{
      for(let i=0;i<250;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('.lisa-summary')?.textContent);
    };
    const button=k=>q('[data-cart-tool='+k+']');
    const mode=async k=>{button(k).click();await wait(()=>button(k).getAttribute('aria-pressed')==='true')};
    const apple=/^Mac/i.test(navigator.userAgentData?.platform??navigator.platform);
    const pointer=(event,x,y,modified=false)=>svg().dispatchEvent(new PointerEvent(event,{pointerId:8,bubbles:true,
      clientX:x,clientY:y,button:0,[apple?'metaKey':'ctrlKey']:modified}));
    await wait(()=>button('invert')&&svg());
    const items=[...q('.cart-tools').querySelectorAll('button')].map(b=>b.dataset.cartTool||b.dataset.lisaTool||'basemap');
    if(items.join()!=='select,invert,add,settings,zoomIn,zoomOut,pan,fit,basemap,refresh')throw Error(items);
    if(root.querySelectorAll('[data-slot]').length!==77)throw Error('Geometry count');
    button('invert').click();
    await wait(()=>root.querySelectorAll('[data-slot][data-selected=true]').length===77);
    const {x,y,width:w,height:h}=svg().getBoundingClientRect();
    if(!q('[data-map-status] .pan-tip')?.textContent.includes(apple?'Command':'Ctrl'))throw Error('Missing shortcut');
    for(const tool of ['select','zoomIn','zoomOut']){
      await mode(tool);
      const before=svg().viewBox.baseVal.x;
      pointer('pointerdown',x+w/2,y+h/2,true);
      pointer('pointermove',x+.54*w,y+h/2);
      pointer('pointerup',x+.56*w,y+h/2);
      await wait(()=>svg().viewBox.baseVal.x<before);
      if(svg().viewBox.baseVal.width!==620||q('[data-zoom-box]')||q('[data-brush=active]')||
         button(tool).getAttribute('aria-pressed')!=='true'||root.querySelectorAll('[data-slot][data-selected=true]').length!==77)
        throw Error('Shortcut changed selection, scale or mode');
    }
    button('fit').click();
    await wait(()=>svg().getAttribute('viewBox')==='0 0 620 500');
    await mode('zoomIn');
    pointer('pointerdown',x+.25*w,y+.25*h);
    pointer('pointermove',x+.7*w,y+.65*h);
    await wait(()=>q('[data-zoom-box]'));
    pointer('pointerup',x+.7*w,y+.65*h);
    await wait(()=>svg().viewBox.baseVal.width<620&&!q('[data-zoom-box]'));
    const box=()=>svg().getAttribute('viewBox'),zoomed=box();
    await mode('pan');
    pointer('pointerdown',x+w*.5,y+h*.5);pointer('pointermove',x+w*.58,y+h*.54);
    pointer('pointerup',x+w*.58,y+h*.54);
    await wait(()=>box()!==zoomed);
    const final=box(),last=svg();
    button('refresh').click();
    await wait(()=>svg()!==last);
    if(final!==box()||root.querySelectorAll('[data-slot][data-selected=true]').length!==77)throw Error('Refresh lost view state');
    const labels=Array.from(root.querySelectorAll('.cart-tools button'),e=>e.title);
    if(labels.length!==10||labels.some(v=>!v))throw Error(JSON.stringify(labels));
    await mode('zoomOut');pointer('pointerdown',x+w*.5,y+h*.5);pointer('pointerup',x+w*.5,y+h*.5);
    await wait(()=>box()!==final);
    button('fit').click();await wait(()=>box()==='0 0 620 500'&&button('select').getAttribute('aria-pressed')==='true');
    button('invert').click();
    await wait(()=>root.querySelectorAll('[data-slot][data-selected=true]').length===0);
    q('[data-map-basemap]').click();await wait(()=>document.querySelector('#base36[open]'));
    document.querySelector('#base36 footer button[type=button]').click();await wait(()=>!document.querySelector('#base36'));
    q('[data-lisa-tool=settings]').click();
    return {final,labels};
  },'navMap500');
  const settings=toggle=>drive('layerSettings',async step=>{
    for(let i=0;i<440;i++){
      const dialog=document.querySelector('#layer-settings-dialog[open]');
      if(dialog){
        const current=dialog.querySelector('[data-current=true]');
        const names=[...dialog.querySelectorAll('[data-layer]')].map(e=>e.dataset.name);
        if(step.endsWith(':toggle')){
          const sw=dialog.querySelector('[data-current=false]').parentElement.querySelector('[role=switch]');
          sw.click();
          for(let j=0;j<150&&sw.getAttribute('aria-checked')==='true';j++)await new Promise(r=>setTimeout(r,20));
        }
        dialog.querySelector('#layer-settings-close').click();
        return {names,text:current.textContent};
      }
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error('Layer dialog');
  },'layerDialog244:'+(toggle?'toggle':'open'));
  const list=await settings(false);
  if(list.names.join()!=='ChicagoCCA')throw Error(JSON.stringify(list));
  const camera=[.45,.4,1.7];
  const back=await call('geoda_view_update',{epoch,id:view.id,camera,basemap:'earth'});
  if(back.view.options.camera.join()!==camera.join())throw Error('Camera update');
  await wait(async()=>{const s=await state();return s.windows.find(w=>w.id===view.id&&w.ready&&w.summary?.background==='offline')});
  const svg=atob((await call('geoda_plot_image',{epoch,id:view.id,format:'svg'})).base64);
  const box=svg.match(/data-panel="[^"]*" viewBox="([^"]+)"/);
  if(!box||Math.abs(Number(box[1].split(' ')[2])-620/1.7)>1e-5||!svg.includes('data-map-background'))throw Error('Map bounds '+svg.slice(0,400));
  if(capture)await capture('camera','[data-study=mapView] [data-map-background]');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  const final=await wait(async()=>{
    const s=await state();
    return !s.empty&&s.epoch!==epoch&&s.windows.some(w=>w.kind==='mapView'&&w.ready&&w.options.camera.join()===camera.join())&&s;
  });
  await drive('study',()=>document.querySelector('[data-study=mapView] [data-lisa-tool=add]').click(),'navMap500');
  await wait(()=>source(()=>!!document.querySelector('#connect-source[open][data-overlay=true]')));
  await source(()=>document.querySelector('[data-source="Sample Data"]').click());
  await wait(()=>source(()=>!!document.querySelector('[data-sample=Carjackings]')));
  await source(()=>document.querySelector('[data-sample=Carjackings]').click());
  const combined=await settings(false);
  if(combined.names.join()!=='ChicagoCCA,Carjackings')throw Error(JSON.stringify(combined));
  const after=await wait(async()=>{
    const s=await state();
    return s.epoch!==final.epoch&&s.windows.filter(w=>w.kind==='mapView'&&w.ready).length===1&&s;
  },'Refresh map after adding a layer');
  const points=await drive('study',async()=>{
    for(let i=0;i<280;i++){
      const root=document.querySelector('[data-study=mapView]');
      const n=root?.querySelectorAll('[data-lisa-layer=Carjackings] circle').length;
      if(n&&root.querySelector('[data-local-base]'))return n;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error('Missing points or basemap');
  },'navMap500');
  if(points!==1412||after.selectedCount!==0)throw Error('Overlay '+points);
  return {camera,moved,combined,points};
}
module.exports={navMap};
