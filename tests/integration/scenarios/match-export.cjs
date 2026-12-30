async function matchExport({call,toolbar,menu,drive,capture,clipboardProbe}){
  const start=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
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
  const {view:{id}}=await call('geoda_view_open',{epoch,kind:'neighborMatch',fields:['TOT_POP','MEDINC'],background:'#c8dae8',outlines:false,spanningTree:true});
  await call('geoda_lisa_navigate',{epoch,id,map:'matches',camera:[.64,.51,1.3]});
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=neighborMatch] '+s);
    for(let i=0;i<300;i++){
      if(q('[data-tree-edges="76"]')){q('[data-match-card]').click();return}
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error('Missing geometry');
  },'matchExport324');
  await wait(async()=>(await state()).selectedCount>0);
  const read=args=>call('geoda_lisa_map',{epoch,id,map:'matches',output:'png',...args});
  const layout={width:796,height:565,dpi:150,transparent:false,x:.74,y:.6};
  const bytes=img=>Uint8Array.from(atob(img.base64),c=>c.charCodeAt(0));
  const png=await read({layout});
  if(!png.selected||png.appearance.outlines||png.camera[2]!==1.3)throw Error('Metadata');
  if(await read({output:'rows'}).then(()=>true,()=>false))throw Error('Use match rows');
  const a=new DataView(bytes(png).buffer);
  if(a.getUint32(16)!==796||a.getUint32(20)!==565||a.getUint32(41)!==5906)throw Error('PNG dimensions or density');
  const bmp=await read({layout,output:'bmp'});
  const b=new DataView(bytes(bmp).buffer);
  if(b.getUint16(0)!==0x424d||b.getUint32(18,true)!==796||b.getUint32(38,true)!==5906)throw Error('BMP');
  const xml=async show=>new TextDecoder().decode(bytes(await read({layout:{...layout,show},output:'svg'})));
  const shown=await xml(true),hidden=await xml(false);
  if(!shown.includes('TOT_POP')||hidden.includes('TOT_POP')||!hidden.includes('<path')||!hidden.includes('data-dpi="150"')||hidden.includes('<image')||hidden.includes('<script'))throw Error('Vector legend');

  if(!shown.includes('data-tree-edges="76"')||!shown.includes('#c8dae8')||!shown.includes('data-marked="true"'))throw Error('Scene');
  const copy=()=>drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=neighborMatch] '+s);
    const wait=async f=>{for(let i=0;i<200;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
    const images=[];
    if(!window.study)Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
      async write([item]){
        const bitmap=await createImageBitmap(await item.getType('image/png'));
        images.push([bitmap.width,bitmap.height]);bitmap.close();
      }
    }});
    try{
      q('.nm-canvas svg').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
      await wait(()=>q('[data-match-copy]'));
      q('[data-match-copy]').click();
      if(!window.study)await wait(()=>images.length);
      return images;
    }finally{if(!window.study)delete navigator.clipboard}
  },'matchExport324');
  const copied=await (clipboardProbe?clipboardProbe(copy,1):copy());
  if(String(copied)!=='1600,900')throw Error('Copy '+copied);
  const preview=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=neighborMatch] '+s);
    const wait=async f=>{for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f)+' '+q('[role=alert]')?.textContent)};
    q('.nm-canvas svg').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));await wait(()=>q('[data-match-export]'));q('[data-match-export]').click();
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
  },'matchExport324');
  if(preview!==(menu?'地图布局预览':'Map Layout Preview'))throw Error(preview);
  if(capture)await capture('layout','[data-study=neighborMatch]');
  const size=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=neighborMatch] '+s);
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
  },'matchExport324');
  if(!menu&&String(size)!=='1592,1130')throw Error('Download '+size);
  return {preview,size,svg:shown.length,png:a.byteLength,bmp:b.byteLength};
}
module.exports={matchExport};
