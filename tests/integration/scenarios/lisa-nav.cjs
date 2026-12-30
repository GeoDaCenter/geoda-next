async function lisaNav({call,toolbar,menu,drive,capture,clipboardProbe}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const {view:parent}=await call('geoda_view_open',{epoch,kind:'lisa26',fields:['p_PHA10'],cluster:true,significance:true});
  let child;
  for(let i=0;i<150&&!child;i++){
    child=(await call('geoda_workspace_state',{})).windows.find(v=>v.ready&&v.sourceId===parent.id);
    if(!child)await new Promise(r=>setTimeout(r,25));
  }
  const {id}=child,map='significance';
  const navigate=(camera,target=id,which=map)=>call('geoda_lisa_navigate',{epoch,id:target,map:which,...(camera&&{camera})});
  const png=target=>call('geoda_lisa_map',{epoch,id:target,map,output:'png'});
  const start=await png(id);
  const moved=await drive('study',async()=>{
    const root=document.querySelector('[data-linked-lisa]'),q=s=>root.querySelector(s),svg=()=>q('.lm-canvas svg');
    const wait=async f=>{
      for(let i=0;i<250;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('.lisa-summary')?.textContent);
    };
    const button=k=>q('[data-cart-tool='+k+']');
    const mode=async k=>{button(k).click();await wait(()=>button(k).getAttribute('aria-pressed')==='true')};
    const pointer=(event,x,y)=>svg().dispatchEvent(new PointerEvent(event,{pointerId:8,bubbles:true,clientX:x,clientY:y,button:0}));
    await wait(()=>button('invert')&&svg());
    q('[data-lisa-significance="1"]').click();
    await wait(()=>q('[data-lisa-significance="1"]').dataset.selected==='72');
    button('invert').click();
    await wait(()=>root.querySelectorAll('[data-marked=true]').length===498);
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
    if(final!==box()||root.querySelectorAll('[data-marked=true]').length!==498)throw Error('Refresh lost view state');
    return box();
  },'lisaNav292');
  const nav=await navigate();
  const main=await navigate(null,parent.id,'cluster');
  if(main.camera.join()!=='0.5,0.5,1'||!(nav.camera[2]>1))throw Error('Cameras not independent');
  const image=await png(parent.id);
  if(image.camera.join()!==nav.camera.join()||image.selected!==498)throw Error('Image camera');
  if(capture)await capture('pan','[data-linked-lisa]');
  const copy=()=>drive('study',async()=>{
    const q=s=>document.querySelector('[data-linked-lisa] '+s);
    const wait=async f=>{for(let i=0;i<200;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
    const images=[];
    if(!window.study)Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
      async write([item]){
        const bitmap=await createImageBitmap(await item.getType('image/png'));
        images.push([bitmap.width,bitmap.height]);bitmap.close();
      }
    }});
    try{
      q('[data-lisa-trigger]').click();
      await wait(()=>q('[data-lisa-copy]'));
      q('[data-lisa-copy]').click();
      if(!window.study)await wait(()=>images.length);
      return images;
    }finally{if(!window.study)delete navigator.clipboard}
  },'lisaNav292');
  const copied=await (clipboardProbe?clipboardProbe(copy,1):copy());
  if(String(copied)!=='1600,900')throw Error('Copy '+copied);
  if(await navigate([.5,.5,0]).then(()=>true,()=>false))throw Error('invalid camera');
  const reset=await navigate([.5,.5,1],parent.id);
  if(reset.id!==id||(await png(id)).base64===image.base64)throw Error('Same camera image');
  await navigate([.35,.4,4]);
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-linked-lisa] '+s),button=k=>q('[data-cart-tool='+k+']');
    const wait=async f=>{for(let i=0;i<160;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
    button('zoomOut').click();
    await wait(()=>button('zoomOut').getAttribute('aria-pressed')==='true');
    const svg=q('.lm-canvas svg'),box=svg.getBoundingClientRect();
    for(const type of ['pointerdown','pointerup'])svg.dispatchEvent(new PointerEvent(type,{bubbles:true,button:0,clientX:box.x+100,clientY:box.y+100}));
    await wait(()=>svg.viewBox.baseVal.width===292);
    button('fit').click();
    await wait(()=>svg.viewBox.baseVal.width===584&&button('select').getAttribute('aria-pressed')==='true');
  },'lisaNav292');
  return {moved,copied,selected:image.selected,initial:start.camera,camera:nav.camera};
}
module.exports={lisaNav};
