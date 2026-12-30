async function degreeImage({call,toolbar,drive,clipboardProbe,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(clipboardProbe)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  await call('geoda_weights',{epoch,action:'create',kind:'rook',name:'ChicagoRook343'});
  const {view}=await call('geoda_connectivity',{epoch,connectivity:'histogram',statistics:true,intervals:4,background:'#141d27'});
  const interact=step=>drive('study',async step=>{
    const q=s=>document.querySelector('.wm22 '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){
        if(q('[role=alert]'))throw Error(q('[role=alert]').textContent);
        if(f())return;
        await new Promise(r=>setTimeout(r,20));
      }
      throw Error(String(f));
    };
    await wait(()=>q('.wm-chart'));
    const popup=async()=>{
      q('.wm-chart').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:202,clientY:166}));
      await wait(()=>q('[data-degree-status]'));
    };
    if(step.endsWith(':check')){
      const rect=q('[data-degree="5.5"] rect');
      rect.focus();
      rect.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
      await wait(()=>rect.parentNode.dataset.selected==='20');
      rect.dispatchEvent(new PointerEvent('pointerover',{bubbles:true}));
      await wait(()=>q('[data-bin-status]').textContent.includes('0.580'));
      const status=q('[data-bin-status]').textContent;
      if(!status.includes('[5.5, 7.75)')||!status.includes('26.0%')||!status.includes('20'))throw Error(status);
      await popup();
      q('[data-degree-status]').click();
      await wait(()=>!q('[data-bin-status]'));
      if(q('[data-degree-status]'))q('[data-degree-status]').click();
      else{await popup();q('[data-degree-status]').click()}
      await wait(()=>q('[data-bin-status]'));
      if(q('[data-degree-status]'))q('[data-lisa-trigger]').click();
      const main=q('main');
      if(main.clientHeight>=390&&q('[data-bin-status]').getBoundingClientRect().bottom>main.getBoundingClientRect().bottom+1)
        throw Error('Histogram status clipped '+main.clientHeight);
      return status;
    }
    if(!q('[data-copy-plot]'))await popup();
    if(step.endsWith(':save')){
      q('[data-save-plot]').click();await wait(()=>q('[data-image-format]'));
      if(q('[data-image-format]').options.length!==3||q('[data-image-side=width]').value!=='1200'||q('[data-image-dpi]').value!=='300')throw Error('Dimension settings');
      const submit=()=>document.querySelector('.image-dimensions button[type=submit]').click();
      if(window.study){submit();return}
      const create=URL.createObjectURL,click=HTMLAnchorElement.prototype.click;
      let result;
      try{
        URL.createObjectURL=b=>{if(b.type==='image/png')result=b;return create.call(URL,b)};
        HTMLAnchorElement.prototype.click=function(){};
        submit();
        for(let i=0;i<300&&!result;i++)await new Promise(r=>setTimeout(r,20));
        const bitmap=await createImageBitmap(result);
        const size=[bitmap.width,bitmap.height];bitmap.close();return size;
      }finally{URL.createObjectURL=create;HTMLAnchorElement.prototype.click=click}

    }
    const images=[];
    if(!window.study)Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
      async write([item]){
        const image=await createImageBitmap(await item.getType('image/png'));
        images.push([image.width,image.height]);image.close();
      }
    }});
    try{
      q('[data-copy-plot]').click();
      if(!window.study)await wait(()=>images.length===1);
      return images;
    }finally{if(!window.study)delete navigator.clipboard}

  },'degreeImage347:'+step);
  const status=await interact('check');
  if(capture)await capture('histogram','[data-bin-status]');
  const image=format=>call('geoda_plot_image',{epoch,id:view.id,width:1128,dpi:150,format});
  const png=await image('png'),svg=await image('svg'),bmp=await image('bmp');
  const xml=atob(svg.base64);
  if(png.width!==1128||png.height!==862||png.base64.length<6000||!png.base64.startsWith('iVBOR')||
     !bmp.base64.startsWith('Qk')||bmp.mimeType!=='image/bmp'||!xml.includes('0.580')||!xml.includes('20/20')||
     !xml.includes('#141d27')||!xml.includes('data-dpi="150"'))throw Error(JSON.stringify([png.height,bmp.base64.slice(0,8),xml.slice(0,130)]));
  const copied=await (clipboardProbe?clipboardProbe(()=>interact('copy'),1):interact('copy'));
  if(String(copied)!=='1200,917')throw Error('Copy '+copied);
  const web=await interact('save');
  if(!clipboardProbe&&String(web)!=='1200,917')throw Error('Download '+web);
  return {status,copied,web,bytes:[png,svg,bmp].map(f=>f.base64.length)};
}
module.exports={degreeImage};
