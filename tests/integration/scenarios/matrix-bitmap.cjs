async function matrixBitmap({call,toolbar,drive,menu,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const fields=['ppov_20','pfood_20','c_ptot12','ALTID'];
  const {view}=await call('geoda_view_open',{epoch,kind:'matrix',fields});
  const image=format=>call('geoda_plot_image',{epoch,id:view.id,format});
  const png=await image('png'),bmp=await image('bmp');
  const bytes=atob(bmp.base64);
  const stride=(bmp.width*3+3)&~3;
  if(bmp.mimeType!=='image/bmp'||png.mimeType!=='image/png'||bmp.width!==png.width||bmp.height!==png.height||
     bytes.slice(0,2)!=='BM'||bytes.length!==54+stride*bmp.height||bytes.charCodeAt(28)!==24)
    throw Error('Invalid bitmap');
  if(await image('svg').then(()=>true,()=>false))throw Error('Unsupported format');
  await drive('study',async()=>{
    const root=document.querySelector('.mx19'),q=s=>root.querySelector(s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f));
    };
    q('canvas').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:250,clientY:180}));
    await wait(()=>q('[data-submenu="Save & Export"]'));
    q('[data-submenu="Save & Export"]').click();
    await wait(()=>q('[data-matrix-format]').getBoundingClientRect().height);
    const f=q('[data-matrix-format]');
    if(f.value!=='png'||f.options.length!==2)throw Error('Default');
    f.value='bmp';f.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>f.value==='bmp');
  },'matrixBitmap448');
  if(capture)await capture('format','.mx19 [data-matrix-format]');
  const size=await drive('study',async()=>{
    const save=()=>document.querySelector('.mx19 [data-save-matrix]').click();
    if(window.study){save();return}
    const create=URL.createObjectURL,click=HTMLAnchorElement.prototype.click;
    let file,name;
    try{
      URL.createObjectURL=b=>{file=b;return create.call(URL,b)};
      HTMLAnchorElement.prototype.click=function(){name=this.download};
      save();
      for(let i=0;i<250&&!name;i++)await new Promise(r=>setTimeout(r,20));
      if(!name?.endsWith('.bmp')||file.type!=='image/bmp')throw Error('BMP download');
      const bitmap=await createImageBitmap(file);
      const size=[bitmap.width,bitmap.height];bitmap.close();
      return size;
    }finally{URL.createObjectURL=create;HTMLAnchorElement.prototype.click=click}
  },'matrixBitmap448');
  if(!menu&&String(size)!==[bmp.width,bmp.height].join())throw Error('Download dimensions');
  return {w:bmp.width,h:bmp.height,length:bytes.length};
}
module.exports={matrixBitmap};
