async function navWeights({call,toolbar,source=toolbar,menu,drive,capture,save,reopen}){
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
  const weightsName='ChicagoRook343';
  await call('geoda_weights',{epoch,action:'create',kind:'rook',name:weightsName});
  const open=opts=>call('geoda_connectivity',{epoch,weightsName,...opts});
  for(const opts of [{connectivity:'map',camera:[.5,.5,.9]},{connectivity:'histogram',camera:[.5,.5,1]},
    {connectivity:'graph',basemap:'dark'}]){
    let failed=false;try{await open(opts)}catch{failed=true}
    if(!failed)throw Error(JSON.stringify(opts));
  }
  const {view}=await open({connectivity:'map'});
  const moved=await drive('study',async()=>{
    const root=document.querySelector('[data-standalone=map]'),q=s=>root.querySelector(s),svg=()=>q('.wm-viewport svg');
    const wait=async f=>{
      for(let i=0;i<250;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('.lisa-summary')?.textContent);
    };
    const button=k=>q('[data-cart-tool='+k+']');
    const mode=async k=>{button(k).click();await wait(()=>button(k).getAttribute('aria-pressed')==='true')};
    const pointer=(event,x,y)=>svg().dispatchEvent(new PointerEvent(event,{pointerId:8,bubbles:true,clientX:x,clientY:y,button:0}));
    await wait(()=>button('invert')&&svg());
    const items=[...q('.cart-tools').querySelectorAll('button')].map(b=>b.dataset.cartTool||b.dataset.lisaTool||'basemap');
    if(items.join()!=='select,invert,add,settings,zoomIn,zoomOut,pan,fit,basemap,refresh')throw Error(items);
    if(!q('.wm-key').textContent.includes('77'))throw Error('Legend count');
    button('invert').click();
    await wait(()=>root.querySelectorAll('[data-slot][stroke="#101820"]').length===77);
    const {x,y,width:w,height:h}=svg().getBoundingClientRect();
    await mode('zoomIn');
    pointer('pointerdown',x+.25*w,y+.25*h);
    pointer('pointermove',x+.7*w,y+.65*h);
    await wait(()=>q('[data-zoom-box]'));
    pointer('pointerup',x+.7*w,y+.65*h);
    await wait(()=>svg().viewBox.baseVal.width<584&&!q('[data-zoom-box]'));
    const box=()=>svg().getAttribute('viewBox'),zoomed=box();
    await mode('pan');
    pointer('pointerdown',x+w*.5,y+h*.5);pointer('pointermove',x+w*.58,y+h*.54);
    pointer('pointerup',x+w*.58,y+h*.54);
    await wait(()=>box()!==zoomed);
    const final=box(),last=svg();
    button('refresh').click();
    await wait(()=>svg()!==last);
    if(final!==box()||root.querySelectorAll('[data-slot][stroke="#101820"]').length!==77)throw Error('Refresh lost view state');
    const labels=Array.from(root.querySelectorAll('.cart-tools button'),e=>e.title);
    if(labels.length!==10||labels.some(v=>!v))throw Error(JSON.stringify(labels));
    await mode('zoomOut');pointer('pointerdown',x+w*.5,y+h*.5);pointer('pointerup',x+w*.5,y+h*.5);
    await wait(()=>box()!==final);
    button('fit').click();await wait(()=>box()==='0 0 584 370'&&button('select').getAttribute('aria-pressed')==='true');
    button('invert').click();
    await wait(()=>root.querySelectorAll('[data-slot][stroke="#101820"]').length===0);
    q('[data-lisa-basemap]').click();await wait(()=>document.querySelector('#base36[open]'));
    document.querySelector('#base36 footer button[type=button]').click();await wait(()=>!document.querySelector('#base36'));
    q('[data-lisa-tool=settings]').click();
    return {final,labels};
  },'navWeights346');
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
  const back=await open({id:view.id,basemap:'atlas',camera:[.45,.4,1.7],legendWidth:174});
  if(back.view.options.camera[2]!==1.7)throw Error(JSON.stringify(back));
  const graph=await open({connectivity:'graph',basemap:'earth',legendPosition:[.1,.15],camera:[.6,.6,1.25]});
  const count=await drive('study',async()=>{
    const root=document.querySelector('[data-standalone=graph]');
    for(let i=0;i<240;i++){
      if(root?.querySelector('[data-local-base]')&&root.querySelector('.legend-dock[data-floating=true]'))
        return root.querySelector('[data-connectivity-edges]').getAttribute('d').split('M').length-1;
      await new Promise(r=>setTimeout(r,30));
    }
    throw Error('Graph tile or legend missing');
  },'graphStyles345');
  if(count!==179)throw Error('links '+count);
  if(capture)await capture('graph','[data-standalone=graph] [data-local-base]');
  await save(wait);
  await toolbar(()=>{
    document.querySelector('[data-tool=CLOSE]').click();
    document.querySelector('.close-workspace [value=close]').click();
  });
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  const final=await wait(async()=>{
    const s=await state();
    return s.epoch!==epoch&&s.windows.filter(w=>w.ready&&w.kind==='weights22').length===2&&s;
  },'Reopen two windows');
  const windows=final.windows.filter(w=>w.kind==='weights22').map(w=>w.options);
  const g=windows.find(o=>o.connectivity==='graph'),m=windows.find(o=>o.connectivity==='map');
  if(g?.basemap!=='earth'||g.camera[2]!==1.25||g.legendPosition.join()!=='0.1,0.15'||m?.legendWidth!==174||
    m.camera[2]!==1.7||m.basemap!=='atlas'||m.legendPosition)throw Error(JSON.stringify(windows));
  await drive('study',()=>document.querySelector('[data-standalone=graph] [data-lisa-tool=add]').click(),'graphStyles345');
  await wait(()=>source(()=>!!document.querySelector('#connect-source[open][data-overlay=true]')));
  await source(()=>document.querySelector('[data-source="Sample Data"]').click());
  await wait(()=>source(()=>!!document.querySelector('[data-sample=Carjackings]')));
  await source(()=>document.querySelector('[data-sample=Carjackings]').click());
  const combined=await settings(false);
  if(combined.names.join()!=='ChicagoCCA,Carjackings')throw Error(JSON.stringify(combined));
  const after=await wait(async()=>{
    const s=await state();
    return s.epoch!==final.epoch&&s.windows.filter(w=>w.kind==='weights22'&&w.ready).length===2&&s;
  },'Refresh both views after adding a layer');
  const points=await drive('study',async()=>{
    for(let i=0;i<280;i++){
      const root=document.querySelector('[data-standalone=graph]');
      const n=root?.querySelectorAll('[data-lisa-layer=Carjackings] circle').length;
      if(n&&root.querySelector('[data-local-base]'))return n;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error('Missing points or basemap');
  },'graphStyles345');
  if(points!==1412||after.selectedCount!==0)throw Error('Overlay '+points);
  return {windows,moved,count,combined,points};
}
module.exports={navWeights};
