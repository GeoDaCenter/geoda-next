async function lisaLayout({call,toolbar,menu,drive,capture}){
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
  const read=args=>call('geoda_lisa_map',{epoch,id,map:'significance',output:'png',...args});
  for(const args of [{layout:{width:6000,height:6000}},{layout:{x:-1}},{layout:{},output:'rows'}]){
    if(await read(args).then(()=>true,()=>false))throw Error('Invalid layout');
  }
  const layout={width:796,height:565,dpi:150,transparent:false,x:.74,y:.6};
  const bytes=img=>Uint8Array.from(atob(img.base64),c=>c.charCodeAt(0));
  const png=await read({layout});
  const a=new DataView(bytes(png).buffer);
  if(a.getUint32(16)!==796||a.getUint32(20)!==565||a.getUint32(41)!==5906)throw Error('PNG dimensions or density');
  const bmp=await read({layout,output:'bmp'});
  const b=new DataView(bytes(bmp).buffer);
  if(b.getUint16(0)!==0x424d||b.getUint32(18,true)!==796||b.getUint32(38,true)!==5906)throw Error('BMP');
  const xml=async show=>new TextDecoder().decode(bytes(await read({layout:{...layout,show},output:'svg'})));
  const shown=await xml(true),hidden=await xml(false);
  if(!shown.includes('p_PHA10')||hidden.includes('p_PHA10')||!hidden.includes('<path')||!hidden.includes('data-dpi="150"')||hidden.includes('<image')||hidden.includes('<script'))throw Error('Vector legend');
  const preview=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-linked-lisa] '+s);
    const wait=async f=>{for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f)+' '+q('[role=alert]')?.textContent)};
    q('[data-lisa-trigger]').click();await wait(()=>q('[data-lisa-export]'));q('[data-lisa-export]').click();
    await wait(()=>q('.lisa-layout[open] .layout-frame img')?.naturalWidth);
    const legend=()=>q('[data-layout-legend]'),show=q('[data-layout-show]'),transparent=q('[data-layout-transparent]');
    if(!show.checked||!transparent.checked||!legend())throw Error('Layout defaults');
    show.click();await wait(()=>!legend()&&transparent.disabled);
    show.click();await wait(()=>legend()&&!transparent.disabled);
    transparent.click();
    const x=parseFloat(legend().style.left);
    legend().dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',shiftKey:true,bubbles:true}));
    await wait(()=>parseFloat(legend().style.left)>x);
    if([...q('[data-layout-format]').options].map(o=>o.value).join()!=='bmp,png,svg')throw Error('Image formats');
    return q('.lisa-layout').getAttribute('aria-label');
  },'lisaLayout300');
  if(preview!==(menu?'地图布局预览':'Map Layout Preview'))throw Error(preview);
  if(capture)await capture('layout','[data-linked-lisa]');
  const size=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-linked-lisa] '+s);
    const wait=async f=>{for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
    q('[data-layout-save]').click();await wait(()=>q('[data-image-units]'));
    const w=q('[data-image-side=width]'),h=q('[data-image-side=height]'),units=q('[data-image-units]');
    if(w.value!=='1592'||h.value!=='1130'||q('[data-image-dpi]').value!=='300')throw Error('Classic size');
    for(const [unit,value] of [['inches','5.31'],['mm','134.79'],['pixels','1592']]){
      units.value=unit;units.dispatchEvent(new Event('change',{bubbles:true}));
      await wait(()=>w.value===value);
    }
    const submit=()=>q('.image-dimensions button[type=submit]').click();
    if(window.study){submit();return}
    const create=URL.createObjectURL,click=HTMLAnchorElement.prototype.click;
    let result;
    try{
      URL.createObjectURL=b=>{if(b.type==='image/png')result=b;return create.call(URL,b)};
      HTMLAnchorElement.prototype.click=function(){};
      submit();await wait(()=>result);
      const bitmap=await createImageBitmap(result);
      const dims=[bitmap.width,bitmap.height];bitmap.close();return dims;
    }finally{URL.createObjectURL=create;HTMLAnchorElement.prototype.click=click}
  },'lisaLayout300');
  if(!menu&&String(size)!=='1592,1130')throw Error('Download '+size);
  return {preview,size,svg:shown.length,png:a.byteLength,bmp:b.byteLength};
}
module.exports={lisaLayout};
